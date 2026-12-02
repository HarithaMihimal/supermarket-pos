import { pool } from '../config/database';
import type { PromotionInput } from '../schemas/promotionSchema';
import { AppError } from '../utils/AppError';

type Promotion = {
  promotion_id: number | string;
  name: string;
  coupon_code: string | null;
  discount_type: 'percentage' | 'fixed';
  discount_value: number | string;
  minimum_subtotal: number | string;
  maximum_discount: number | string | null;
  usage_limit: number | null;
  usage_count: number;
};

function calculateDiscount(promotion: Promotion, subtotal: number) {
  const raw = promotion.discount_type === 'percentage'
    ? subtotal * Number(promotion.discount_value) / 100
    : Number(promotion.discount_value);
  const maximum = promotion.maximum_discount === null ? raw : Math.min(raw, Number(promotion.maximum_discount));
  return Math.min(subtotal, Math.round(maximum * 100) / 100);
}

export async function listPromotions(branchId: number) {
  const result = await pool.query(
    `SELECT promotion_id, name, coupon_code, discount_type, discount_value,
            minimum_subtotal, maximum_discount, usage_limit, usage_count,
            starts_at, ends_at, active, created_at
     FROM promotions WHERE branch_id = $1 ORDER BY created_at DESC`,
    [branchId],
  );
  return result.rows;
}

export async function createPromotion(branchId: number, userId: number, data: PromotionInput) {
  try {
    const result = await pool.query(
      `INSERT INTO promotions
         (branch_id, name, coupon_code, discount_type, discount_value,
          minimum_subtotal, maximum_discount, usage_limit, starts_at, ends_at, created_by)
       VALUES ($1, $2, NULLIF(upper($3), ''), $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        branchId, data.name, data.coupon_code ?? null, data.discount_type, data.discount_value,
        data.minimum_subtotal, data.maximum_discount ?? null, data.usage_limit ?? null,
        data.starts_at, data.ends_at, userId,
      ],
    );
    return result.rows[0];
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      throw new AppError(409, 'That coupon code is already in use for this branch');
    }
    throw error;
  }
}

export async function setPromotionActive(promotionId: number, branchId: number, active: boolean) {
  const result = await pool.query(
    `UPDATE promotions SET active = $1
     WHERE promotion_id = $2 AND branch_id = $3
     RETURNING *`,
    [active, promotionId, branchId],
  );
  if (!result.rowCount) throw new AppError(404, 'Promotion not found');
  return result.rows[0];
}

export async function quotePromotion(branchId: number, subtotal: number, couponCode?: string) {
  const result = await pool.query<Promotion>(
    `SELECT promotion_id, name, coupon_code, discount_type, discount_value,
            minimum_subtotal, maximum_discount, usage_limit, usage_count
     FROM promotions
     WHERE branch_id = $1 AND active = TRUE
       AND starts_at <= NOW() AND ends_at > NOW()
       AND (usage_limit IS NULL OR usage_count < usage_limit)
       AND minimum_subtotal <= $2
       AND (($3::text IS NULL AND coupon_code IS NULL)
         OR upper(coupon_code) = upper($3))
     ORDER BY coupon_code NULLS LAST, promotion_id`,
    [branchId, subtotal, couponCode || null],
  );

  if (couponCode && !result.rowCount) throw new AppError(400, 'Coupon is invalid, expired, or not applicable');
  let best: Promotion | null = null;
  let discountAmount = 0;
  for (const candidate of result.rows) {
    const discount = calculateDiscount(candidate, subtotal);
    if (discount > discountAmount) {
      best = candidate;
      discountAmount = discount;
    }
  }
  return {
    promotion_id: best ? Number(best.promotion_id) : null,
    name: best?.name ?? null,
    coupon_code: best?.coupon_code ?? null,
    discount_amount: discountAmount,
    subtotal,
    total: Math.round((subtotal - discountAmount) * 100) / 100,
  };
}

export { calculateDiscount };
