import { z } from 'zod';

export const customerSchema = z.object({
  full_name: z.string().trim().min(2).max(150),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(255).optional(),
  credit_limit: z.number().finite().min(0).max(100000000).optional(),
}).strict();

export const customerUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(150).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(255).optional(),
  credit_limit: z.number().finite().min(0).max(100000000).optional(),
  active: z.boolean().optional(),
}).strict();

export const customerPaymentSchema = z.object({
  amount: z.number().positive().finite().max(100000000),
  reference: z.string().trim().max(150).optional(),
}).strict();
