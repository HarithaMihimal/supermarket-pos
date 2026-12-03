import { pool } from '../config/database';
import { AuthorizedSaleInput } from '../schemas/saleSchema';
import { SalesHistoryQuery } from '../schemas/salesHistorySchema';
import { AppError } from '../utils/AppError';
import { calculateDiscount } from './promotionRepository';

type SaleCustomer = {
  loyalty_points: number | string;
  credit_limit: number | string;
  account_balance: number | string;
};

export async function createSale(data: AuthorizedSaleInput) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const requestedQuantities = new Map<number, number>();
    for (const item of data.items) {
      requestedQuantities.set(
        item.product_id,
        (requestedQuantities.get(item.product_id) ?? 0) + item.quantity,
      );
    }

    const productIds = [...requestedQuantities.keys()];
    const products = await client.query(
      `SELECT p.product_id, p.name, p.selling_price, i.quantity
       FROM products p
       JOIN inventory i ON i.product_id = p.product_id AND i.branch_id = $1
       WHERE p.product_id = ANY($2::bigint[]) AND p.active = TRUE
       FOR UPDATE`,
      [data.branch_id, productIds],
    );

    if (products.rows.length !== new Set(productIds).size) {
      throw new AppError(400, 'One or more products are unavailable');
    }

    const productMap = new Map(products.rows.map(product => [Number(product.product_id), product]));
    let total = 0;
    const lineItems = data.items.map(item => {
      const product = productMap.get(item.product_id);
      const requestedQuantity = requestedQuantities.get(item.product_id) ?? 0;
      if (!product || Number(product.quantity) < requestedQuantity) {
        throw new AppError(400, `Insufficient stock for ${product?.name ?? 'product'}`);
      }
      const unitPrice = Number(product.selling_price);
      const subtotal = Math.round(unitPrice * item.quantity * 100) / 100;
      total += subtotal;
      return { ...item, unitPrice, subtotal };
    });

    total = Math.round(total * 100) / 100;
    const itemSubtotal = total;
    let promotion: {
      promotion_id: number | string;
      name: string;
      coupon_code: string | null;
      discount_type: 'percentage' | 'fixed';
      discount_value: number | string;
      minimum_subtotal: number | string;
      maximum_discount: number | string | null;
      usage_limit: number | null;
      usage_count: number;
    } | null = null;
    if (data.coupon_code || total > 0) {
      const promotionResult = await client.query(
        `SELECT promotion_id, name, coupon_code, discount_type, discount_value,
                minimum_subtotal, maximum_discount, usage_limit, usage_count
         FROM promotions
         WHERE branch_id = $1 AND active = TRUE
           AND starts_at <= NOW() AND ends_at > NOW()
           AND (usage_limit IS NULL OR usage_count < usage_limit)
           AND minimum_subtotal <= $2
           AND (($3::text IS NULL AND coupon_code IS NULL)
             OR upper(coupon_code) = upper($3))
         ORDER BY coupon_code NULLS LAST, promotion_id
         FOR UPDATE`,
        [data.branch_id, total, data.coupon_code ?? null],
      );
      if (data.coupon_code && !promotionResult.rowCount) {
        throw new AppError(400, 'Coupon is invalid, expired, or not applicable');
      }
      for (const candidate of promotionResult.rows) {
        if (!promotion || calculateDiscount(candidate, total) > calculateDiscount(promotion, total)) {
          promotion = candidate;
        }
      }
    }
    const promotionDiscount = promotion ? calculateDiscount(promotion, total) : 0;
    total = Math.round((total - promotionDiscount) * 100) / 100;
    let customer: SaleCustomer | null = null;
    let redemptionValue = 0;
    if (data.customer_id) {
      const customerResult = await client.query(
        'SELECT * FROM customers WHERE customer_id = $1 AND branch_id = $2 AND active = TRUE FOR UPDATE',
        [data.customer_id, data.branch_id],
      );
      if (!customerResult.rowCount) throw new AppError(400, 'Customer is unavailable');
      const lockedCustomer: SaleCustomer = customerResult.rows[0];
      customer = lockedCustomer;

      const requestedRedemption = data.loyalty_points_redeemed ?? 0;
      if (requestedRedemption < 0 || requestedRedemption % 100 !== 0) {
        throw new AppError(400, 'Loyalty redemption must use complete 100-point blocks');
      }
      if (requestedRedemption > Number(lockedCustomer.loyalty_points)) {
        throw new AppError(400, 'Customer does not have enough loyalty points');
      }
      redemptionValue = Math.min(total, requestedRedemption);
      redemptionValue = Math.min(redemptionValue, Math.floor(redemptionValue / 100) * 100);
      if (requestedRedemption > redemptionValue) {
        throw new AppError(400, 'Loyalty points cannot exceed the sale total');
      }
    } else if ((data.loyalty_points_redeemed ?? 0) > 0) {
      throw new AppError(400, 'Select a customer to redeem loyalty points');
    }
    if (redemptionValue > 0) {
      total = Math.round((total - redemptionValue) * 100) / 100;
    }
    const totalDiscountAmount = Math.round((promotionDiscount + redemptionValue) * 100) / 100;
    const loyaltyPointsEarned = customer ? Math.floor(total / 100) : 0;

    if (data.payment_method === 'store_credit') {
      if (!customer) throw new AppError(400, 'Select a customer for a store-credit sale');
      if (data.amount_paid !== 0) throw new AppError(400, 'Store-credit sales must use a zero cash payment');
      const creditLimit = Number(customer.credit_limit);
      const newBalance = Number(customer.account_balance) + total;
      if (newBalance > creditLimit) {
        throw new AppError(400, `Credit limit exceeded. Available credit: ${Math.max(0, creditLimit - Number(customer.account_balance)).toFixed(2)}`);
      }
    }
    if (data.amount_paid < total) {
      if (data.payment_method !== 'store_credit') {
        throw new AppError(400, 'Payment amount is less than the sale total');
      }
    }
    if (!['cash', 'store_credit'].includes(data.payment_method) && data.amount_paid !== total) {
      throw new AppError(400, 'Card and bank transfer payments must match the sale total');
    }

    const sale = await client.query(
      `INSERT INTO sales
         (branch_id, cashier_id, customer_id, promotion_id, discount_amount, loyalty_discount_amount, total_amount,
          loyalty_points_redeemed, loyalty_points_earned)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING sale_id, total_amount, created_at`,
      [
        data.branch_id,
        data.cashier_id,
        data.customer_id ?? null,
        promotion?.promotion_id ?? null,
        promotionDiscount,
        redemptionValue,
        total,
        data.loyalty_points_redeemed ?? 0,
        loyaltyPointsEarned,
      ],
    );

    const lineDiscounts = lineItems.map(item => itemSubtotal > 0
      ? Math.min(
        item.subtotal,
        Math.floor((totalDiscountAmount * item.subtotal / itemSubtotal) * 100 + 1e-8) / 100,
      )
      : 0);
    let remainingDiscount = Math.round(
      (totalDiscountAmount - lineDiscounts.reduce((sum, discount) => sum + discount, 0)) * 100,
    ) / 100;
    for (let index = 0; index < lineItems.length && remainingDiscount > 0; index += 1) {
      const available = Math.round((lineItems[index].subtotal - lineDiscounts[index]) * 100) / 100;
      const additionalDiscount = Math.min(available, remainingDiscount);
      lineDiscounts[index] = Math.round((lineDiscounts[index] + additionalDiscount) * 100) / 100;
      remainingDiscount = Math.round((remainingDiscount - additionalDiscount) * 100) / 100;
    }

    for (let index = 0; index < lineItems.length; index += 1) {
      const item = lineItems[index];
      await client.query(
        `INSERT INTO sale_items
           (sale_id, product_id, quantity, unit_price, subtotal, line_discount_amount)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [sale.rows[0].sale_id, item.product_id, item.quantity, item.unitPrice, item.subtotal, lineDiscounts[index]],
      );
      await client.query(
        `UPDATE inventory SET quantity = quantity - $1
         WHERE branch_id = $2 AND product_id = $3`,
        [item.quantity, data.branch_id, item.product_id],
      );
      await client.query(
        `INSERT INTO inventory_movements
           (branch_id, product_id, quantity_delta, reason, note)
         VALUES ($1, $2, $3, 'sale', $4)`,
        [data.branch_id, item.product_id, -item.quantity, `Sale ${sale.rows[0].sale_id}`],
      );
    }

    await client.query(
      `INSERT INTO payments (sale_id, amount, payment_method, change_amount, payment_reference)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        sale.rows[0].sale_id,
        data.amount_paid,
        data.payment_method,
        data.payment_method === 'store_credit'
          ? 0
          : Math.round((data.amount_paid - total) * 100) / 100,
        data.payment_reference ?? null,
      ],
    );
    if (customer) {
      if (data.payment_method === 'store_credit') {
        await client.query(
          'UPDATE customers SET account_balance = account_balance + $1, updated_at = NOW() WHERE customer_id = $2',
          [total, data.customer_id],
        );
        await client.query(
          `INSERT INTO customer_transactions
             (customer_id, branch_id, sale_id, transaction_type, amount_delta, points_delta, note, created_by)
           VALUES ($1, $2, $3, 'sale', $4, 0, 'Store-credit purchase', $5)`,
          [data.customer_id, data.branch_id, sale.rows[0].sale_id, total, data.cashier_id],
        );
      }
      if ((data.loyalty_points_redeemed ?? 0) > 0) {
        await client.query(
          'UPDATE customers SET loyalty_points = loyalty_points - $1 WHERE customer_id = $2',
          [data.loyalty_points_redeemed, data.customer_id],
        );
        await client.query(
          `INSERT INTO customer_transactions
             (customer_id, branch_id, sale_id, transaction_type, amount_delta, points_delta, note, created_by)
           VALUES ($1, $2, $3, 'loyalty_redeem', 0, $4, 'Redeemed loyalty points', $5)`,
          [data.customer_id, data.branch_id, sale.rows[0].sale_id, -(data.loyalty_points_redeemed ?? 0), data.cashier_id],
        );
      }
      if (loyaltyPointsEarned > 0) {
        await client.query(
          'UPDATE customers SET loyalty_points = loyalty_points + $1 WHERE customer_id = $2',
          [loyaltyPointsEarned, data.customer_id],
        );
        await client.query(
          `INSERT INTO customer_transactions
             (customer_id, branch_id, sale_id, transaction_type, amount_delta, points_delta, note, created_by)
           VALUES ($1, $2, $3, 'loyalty_earn', 0, $4, 'Points earned from purchase', $5)`,
          [data.customer_id, data.branch_id, sale.rows[0].sale_id, loyaltyPointsEarned, data.cashier_id],
        );
      }
    }
    if (promotion) {
      await client.query(
        'UPDATE promotions SET usage_count = usage_count + 1 WHERE promotion_id = $1',
        [promotion.promotion_id],
      );
    }
    await client.query('COMMIT');

    return {
      ...sale.rows[0],
      promotion_name: promotion?.name ?? null,
      discount_amount: promotionDiscount,
      loyalty_discount_amount: redemptionValue,
      payment_method: data.payment_method,
      change: data.payment_method === 'store_credit'
        ? 0
        : Math.round((data.amount_paid - total) * 100) / 100,
      items: lineItems,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function listSales(query: SalesHistoryQuery, timeZone: string) {
  const values: (string | number)[] = [query.branch_id, timeZone];
  const filters = ['s.branch_id = $1'];

  if (query.search) {
    values.push(`%${query.search}%`);
    filters.push(`(CAST(s.sale_id AS TEXT) ILIKE $${values.length} OR u.full_name ILIKE $${values.length})`);
  }
  if (query.payment_method !== 'all') {
    values.push(query.payment_method);
    filters.push(`p.payment_method = $${values.length}`);
  }
  if (query.from) {
    values.push(query.from);
    filters.push(`s.created_at >= ($${values.length}::date::timestamp AT TIME ZONE $2)`);
  }
  if (query.to) {
    values.push(query.to);
    filters.push(`s.created_at < (($${values.length}::date + 1)::timestamp AT TIME ZONE $2)`);
  }

  values.push(query.limit);
  const result = await pool.query(`
    SELECT s.sale_id, s.total_amount, s.discount_amount, s.loyalty_discount_amount,
           promo.name AS promotion_name, s.status, s.created_at,
           u.full_name AS cashier,
           p.amount AS amount_paid, p.change_amount, p.payment_method, p.payment_reference,
           COUNT(si.sale_item_id)::int AS item_count
    FROM sales s
    JOIN users u ON u.user_id = s.cashier_id
    JOIN payments p ON p.sale_id = s.sale_id
    LEFT JOIN promotions promo ON promo.promotion_id = s.promotion_id
    LEFT JOIN sale_items si ON si.sale_id = s.sale_id
    WHERE ${filters.join(' AND ')}
    GROUP BY s.sale_id, u.full_name, p.payment_id, promo.name
    ORDER BY s.created_at DESC
    LIMIT $${values.length}
  `, values);

  return result.rows;
}

export async function getSaleDetails(saleId: number, branchId: number) {
  const saleResult = await pool.query(`
    SELECT s.sale_id, s.branch_id, s.total_amount, s.discount_amount, s.loyalty_discount_amount,
           promo.name AS promotion_name, s.status, s.created_at,
           u.full_name AS cashier, u.email AS cashier_email,
           p.payment_id, p.amount AS amount_paid, p.change_amount,
           p.payment_method, p.payment_reference, p.created_at AS paid_at
    FROM sales s
    JOIN users u ON u.user_id = s.cashier_id
    JOIN payments p ON p.sale_id = s.sale_id
    LEFT JOIN promotions promo ON promo.promotion_id = s.promotion_id
    WHERE s.sale_id = $1 AND s.branch_id = $2
  `, [saleId, branchId]);

  if (!saleResult.rowCount) return null;

  const itemsResult = await pool.query(`
    SELECT si.sale_item_id, si.product_id, p.name, p.barcode,
           si.quantity, si.unit_price, si.subtotal
    FROM sale_items si
    JOIN products p ON p.product_id = si.product_id
    JOIN sales s ON s.sale_id = si.sale_id
    WHERE si.sale_id = $1 AND s.branch_id = $2
    ORDER BY si.sale_item_id
  `, [saleId, branchId]);

  return {
    ...saleResult.rows[0],
    items: itemsResult.rows,
  };
}
