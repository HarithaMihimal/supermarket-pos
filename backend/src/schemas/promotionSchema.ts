import { z } from 'zod';

const hasAtMostTwoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;

const promotionFields = {
  name: z.string().trim().min(2).max(120),
  coupon_code: z.string().trim().min(2).max(40).optional().nullable(),
  discount_type: z.enum(['percentage', 'fixed']),
  discount_value: z.number().positive().finite().max(100000000),
  minimum_subtotal: z.number().min(0).finite().max(100000000).default(0),
  maximum_discount: z.number().positive().finite().max(100000000).optional().nullable(),
  usage_limit: z.number().int().positive().max(100000000).optional().nullable(),
  starts_at: z.string().datetime({ offset: true }),
  ends_at: z.string().datetime({ offset: true }),
};

export const promotionSchema = z.object(promotionFields).strict().refine(
  data => new Date(data.ends_at) > new Date(data.starts_at),
  { message: 'End date must be after start date', path: ['ends_at'] },
).refine(
  data => data.discount_type !== 'percentage' || data.discount_value <= 100,
  { message: 'Percentage discount cannot exceed 100', path: ['discount_value'] },
).refine(
  data => [data.discount_value, data.minimum_subtotal, data.maximum_discount ?? 0]
    .every(hasAtMostTwoDecimals),
  { message: 'Promotion amounts must have at most 2 decimal places', path: ['discount_value'] },
);

export const promotionStatusSchema = z.object({
  active: z.boolean(),
}).strict();

export const promotionQuoteSchema = z.object({
  subtotal: z.number().positive().finite().max(100000000),
  coupon_code: z.string().trim().max(40).optional(),
}).strict();

export type PromotionInput = z.infer<typeof promotionSchema>;
