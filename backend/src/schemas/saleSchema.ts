import { z } from 'zod';

const saleItemSchema = z.object({
  product_id: z.coerce.number().int().positive(),
  quantity: z.number().positive().finite(),
}).strict();

export const saleSchema = z.object({
  items: z.array(saleItemSchema).min(1).max(100),
  payment_method: z.enum(['cash', 'card', 'bank_transfer', 'store_credit']),
  amount_paid: z.number().min(0).finite(),
  payment_reference: z.string().trim().max(150).optional(),
  customer_id: z.coerce.number().int().positive().optional(),
  loyalty_points_redeemed: z.number().int().min(0).max(1000000).optional(),
  coupon_code: z.string().trim().min(2).max(40).optional(),
}).strict();

export type SaleInput = z.infer<typeof saleSchema>;
export type AuthorizedSaleInput = SaleInput & {
  branch_id: number;
  cashier_id: number;
};
