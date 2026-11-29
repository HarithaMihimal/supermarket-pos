import type { NextFunction, Request, Response } from 'express';
import { customerPaymentSchema, customerSchema, customerUpdateSchema } from '../schemas/customerSchema';
import { productIdSchema } from '../schemas/productSchema';
import * as customerService from '../services/customerService';
import { writeAudit } from '../utils/audit';

export async function listCustomers(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
    res.json({ success: true, data: await customerService.listCustomers(req.user.branchId, search) });
  } catch (error) {
    next(error);
  }
}

export async function getCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    const id = productIdSchema.parse(req.params.id);
    res.json({ success: true, data: await customerService.getCustomer(id, req.user.branchId) });
  } catch (error) {
    next(error);
  }
}

export async function createCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    const customer = await customerService.createCustomer(req.user.branchId, customerSchema.parse(req.body));
    await writeAudit(req, 'customer.created', 'customer', customer.customer_id, { full_name: customer.full_name });
    res.status(201).json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
}

export async function updateCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    const id = productIdSchema.parse(req.params.id);
    const customer = await customerService.updateCustomer(id, req.user.branchId, customerUpdateSchema.parse(req.body));
    await writeAudit(req, 'customer.updated', 'customer', id, {});
    res.json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
}

export async function addCustomerPayment(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    const id = productIdSchema.parse(req.params.id);
    const data = customerPaymentSchema.parse(req.body);
    const customer = await customerService.addCustomerPayment(id, req.user.branchId, req.user.userId, data.amount, data.reference);
    await writeAudit(req, 'customer.payment', 'customer', id, { amount: data.amount });
    res.json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
}

export async function listCustomerTransactions(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    const id = productIdSchema.parse(req.params.id);
    res.json({ success: true, data: await customerService.listCustomerTransactions(id, req.user.branchId) });
  } catch (error) {
    next(error);
  }
}
