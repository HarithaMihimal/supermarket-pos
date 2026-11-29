import { pool } from '../config/database';
import { AppError } from '../utils/AppError';

type CustomerInput = {
  full_name: string;
  phone?: string;
  email?: string;
  credit_limit?: number;
};

export async function listCustomers(branchId: number, search?: string) {
  const values: (number | string)[] = [branchId];
  let filter = 'branch_id = $1';
  if (search) {
    values.push(`%${search}%`);
    filter += ` AND (full_name ILIKE $${values.length} OR COALESCE(phone, '') ILIKE $${values.length} OR COALESCE(email, '') ILIKE $${values.length})`;
  }
  const result = await pool.query(
    `SELECT customer_id, branch_id, full_name, phone, email, loyalty_points,
            credit_limit, account_balance, active, created_at, updated_at
     FROM customers WHERE ${filter} AND active = TRUE
     ORDER BY full_name LIMIT 200`,
    values,
  );
  return result.rows;
}

export async function getCustomer(customerId: number, branchId: number) {
  const result = await pool.query(
    `SELECT customer_id, branch_id, full_name, phone, email, loyalty_points,
            credit_limit, account_balance, active, created_at, updated_at
     FROM customers WHERE customer_id = $1 AND branch_id = $2`,
    [customerId, branchId],
  );
  return result.rows[0] ?? null;
}

export async function createCustomer(branchId: number, data: CustomerInput) {
  try {
    const result = await pool.query(
      `INSERT INTO customers (branch_id, full_name, phone, email, credit_limit)
       VALUES ($1, $2, NULLIF($3, ''), NULLIF($4, ''), $5)
       RETURNING *`,
      [branchId, data.full_name, data.phone ?? '', data.email ?? '', data.credit_limit ?? 0],
    );
    return result.rows[0];
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === '23505') throw new AppError(409, 'A customer with this phone or email already exists');
    throw error;
  }
}

export async function updateCustomer(customerId: number, branchId: number, data: {
  full_name?: string; phone?: string; email?: string; credit_limit?: number; active?: boolean;
}) {
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    values.push(key === 'phone' || key === 'email' ? (value === '' ? null : value) : value);
    fields.push(`${key === 'full_name' ? 'full_name' : key} = $${values.length}`);
  }
  if (!fields.length) return getCustomer(customerId, branchId);
  values.push(customerId, branchId);
  fields.push('updated_at = NOW()');
  const result = await pool.query(
    `UPDATE customers SET ${fields.join(', ')}
     WHERE customer_id = $${values.length - 1} AND branch_id = $${values.length}
     RETURNING *`,
    values,
  );
  if (!result.rowCount) throw new AppError(404, 'Customer not found');
  return result.rows[0];
}

export async function addCustomerPayment(
  customerId: number,
  branchId: number,
  userId: number,
  amount: number,
  reference?: string,
) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const customer = await client.query(
      'SELECT * FROM customers WHERE customer_id = $1 AND branch_id = $2 FOR UPDATE',
      [customerId, branchId],
    );
    if (!customer.rowCount) throw new AppError(404, 'Customer not found');
    const balance = Number(customer.rows[0].account_balance);
    if (amount > balance) throw new AppError(400, 'Payment exceeds the customer account balance');

    await client.query(
      'UPDATE customers SET account_balance = account_balance - $1, updated_at = NOW() WHERE customer_id = $2',
      [amount, customerId],
    );
    await client.query(
      `INSERT INTO customer_transactions
       (customer_id, branch_id, transaction_type, amount_delta, points_delta, note, created_by)
       VALUES ($1, $2, 'payment', $3, 0, $4, $5)`,
      [customerId, branchId, -amount, reference ?? 'Account payment', userId],
    );
    const updated = await client.query(
      'SELECT * FROM customers WHERE customer_id = $1',
      [customerId],
    );
    await client.query('COMMIT');
    return updated.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function listCustomerTransactions(customerId: number, branchId: number) {
  const customer = await getCustomer(customerId, branchId);
  if (!customer) throw new AppError(404, 'Customer not found');
  const result = await pool.query(
    `SELECT ct.*, u.full_name AS created_by_name
     FROM customer_transactions ct
     LEFT JOIN users u ON u.user_id = ct.created_by
     WHERE ct.customer_id = $1 AND ct.branch_id = $2
     ORDER BY ct.created_at DESC LIMIT 300`,
    [customerId, branchId],
  );
  return { customer, transactions: result.rows };
}
