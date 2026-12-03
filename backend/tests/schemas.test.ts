import assert from 'node:assert/strict';
import test from 'node:test';
import { loginSchema, signupSchema } from '../src/schemas/authSchema';
import { saleSchema } from '../src/schemas/saleSchema';
import { productSchema } from '../src/schemas/productSchema';
import { inventoryAdjustmentSchema, stockTransferSchema } from '../src/schemas/inventorySchema';
import { reportQuerySchema } from '../src/schemas/reportSchema';
import { salesHistoryQuerySchema } from '../src/schemas/salesHistorySchema';
import { promotionSchema } from '../src/schemas/promotionSchema';
import { calculateDiscount } from '../src/repositories/promotionRepository';
import { getLocalDate, parseTimeZone } from '../src/utils/timeZone';

test('login schema rejects malformed credentials', () => {
  assert.equal(loginSchema.safeParse({ email: 'not-an-email', password: '' }).success, false);
});

test('signup schema requires a strong enough password and name', () => {
  assert.equal(signupSchema.safeParse({
    full_name: 'New Cashier',
    email: 'cashier@example.com',
    password: 'short',
  }).success, false);
  assert.equal(signupSchema.safeParse({
    full_name: 'New Cashier',
    email: 'cashier@example.com',
    password: 'secure-password',
  }).success, true);
});

test('sale schema accepts supported payment methods and references', () => {
  const result = saleSchema.safeParse({
    items: [{ product_id: 1, quantity: 2 }],
    payment_method: 'card',
    amount_paid: 20,
    payment_reference: 'AUTH-123',
  });
  assert.equal(result.success, true);
});

test('sale schema accepts an optional coupon code', () => {
  const result = saleSchema.safeParse({
    items: [{ product_id: 1, quantity: 2 }],
    payment_method: 'cash',
    amount_paid: 20,
    coupon_code: 'SAVE10',
  });
  assert.equal(result.success, true);
});

test('promotion schema validates discount type and schedule', () => {
  const valid = {
    name: 'Weekend sale',
    coupon_code: 'WEEKEND',
    discount_type: 'percentage',
    discount_value: 10,
    minimum_subtotal: 100.29,
    starts_at: '2026-12-01T00:00:00.000Z',
    ends_at: '2026-12-31T23:59:59.000Z',
  };
  assert.equal(promotionSchema.safeParse(valid).success, true);
  assert.equal(promotionSchema.safeParse({ ...valid, discount_value: 101 }).success, false);
  assert.equal(promotionSchema.safeParse({ ...valid, discount_value: 10.001 }).success, false);
  assert.equal(promotionSchema.safeParse({ ...valid, ends_at: valid.starts_at }).success, false);
});

test('promotion discount calculation applies percentage, cap, and subtotal limits', () => {
  const promotion = {
    promotion_id: 1,
    name: 'Test deal',
    coupon_code: null,
    discount_type: 'percentage' as const,
    discount_value: 10.5,
    minimum_subtotal: 0,
    maximum_discount: 20,
    usage_limit: null,
    usage_count: 0,
  };
  assert.equal(calculateDiscount(promotion, 100), 10.5);
  assert.equal(calculateDiscount({ ...promotion, discount_type: 'fixed', discount_value: 25 }, 100), 20);
  assert.equal(calculateDiscount({ ...promotion, discount_type: 'fixed', discount_value: 25 }, 10), 10);
});

test('product schema rejects prices with more than two decimals', () => {
  assert.equal(productSchema.safeParse({
    name: 'Test product',
    barcode: '12345',
    category_id: 1,
    cost_price: 1.001,
    selling_price: 2,
    active: true,
  }).success, false);
});

test('inventory adjustment schema accepts numeric values returned by PostgreSQL', () => {
  const result = inventoryAdjustmentSchema.safeParse({
    product_id: '1',
    quantity_delta: '2',
    reason: 'receipt',
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.product_id, 1);
    assert.equal(result.data.quantity_delta, 2);
  }
});

test('inventory adjustments cannot select another branch', () => {
  assert.equal(inventoryAdjustmentSchema.safeParse({
    branch_id: 2,
    product_id: 1,
    quantity_delta: 1,
    reason: 'adjustment',
  }).success, false);
});

test('stock transfer schema validates precision and rejects duplicate products', () => {
  assert.equal(stockTransferSchema.safeParse({
    destination_branch_id: 2,
    items: [{ product_id: 1, quantity: 1.125 }],
  }).success, true);
  assert.equal(stockTransferSchema.safeParse({
    destination_branch_id: 2,
    items: [{ product_id: 1, quantity: 1 }, { product_id: 1, quantity: 2 }],
  }).success, false);
  assert.equal(stockTransferSchema.safeParse({
    destination_branch_id: 2,
    items: [{ product_id: 1, quantity: 1.0001 }],
  }).success, false);
});

test('sales history requests cannot select another branch', () => {
  assert.equal(salesHistoryQuerySchema.safeParse({ branch_id: 2 }).success, false);
  assert.equal(salesHistoryQuerySchema.safeParse({ payment_method: 'cash' }).success, true);
});

test('report query accepts valid date ranges and grouping', () => {
  const result = reportQuerySchema.safeParse({
    from: '2026-10-01',
    to: '2026-10-31',
    group_by: 'month',
  });
  assert.equal(result.success, true);
});

test('report query rejects invalid dates and reversed ranges', () => {
  assert.equal(reportQuerySchema.safeParse({
    from: '2026-02-30',
    to: '2026-03-01',
  }).success, false);
  assert.equal(reportQuerySchema.safeParse({
    from: '2026-10-02',
    to: '2026-10-01',
  }).success, false);
});

test('time zone validation accepts IANA zones and rejects invalid values', () => {
  assert.equal(parseTimeZone('America/Los_Angeles'), 'America/Los_Angeles');
  assert.equal(parseTimeZone('Asia/Tokyo'), 'Asia/Tokyo');
  assert.equal(timeZoneParseFails('Not/A_Zone'), true);
  assert.equal(timeZoneParseFails(undefined), true);
});

test('local dates are calculated in the requested time zone', () => {
  const instant = new Date('2026-01-01T01:00:00.000Z');
  assert.equal(getLocalDate(instant, 'America/Los_Angeles'), '2025-12-31');
  assert.equal(getLocalDate(instant, 'Asia/Tokyo'), '2026-01-01');
});

function timeZoneParseFails(value: string | undefined) {
  return !safeParseTimeZone(value);
}

function safeParseTimeZone(value: string | undefined) {
  try {
    parseTimeZone(value);
    return true;
  } catch {
    return false;
  }
}
