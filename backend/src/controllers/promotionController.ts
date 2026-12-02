import type { NextFunction, Request, Response } from 'express';
import { productIdSchema } from '../schemas/productSchema';
import { promotionQuoteSchema, promotionSchema, promotionStatusSchema } from '../schemas/promotionSchema';
import * as promotionService from '../services/promotionService';
import { writeAudit } from '../utils/audit';

export async function listPromotions(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    res.json({ success: true, data: await promotionService.listPromotions(req.user.branchId) });
  } catch (error) {
    next(error);
  }
}

export async function createPromotion(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    const promotion = await promotionService.createPromotion(
      req.user.branchId,
      req.user.userId,
      promotionSchema.parse(req.body),
    );
    await writeAudit(req, 'promotion.created', 'promotion', promotion.promotion_id, { name: promotion.name });
    res.status(201).json({ success: true, data: promotion });
  } catch (error) {
    next(error);
  }
}

export async function updatePromotionStatus(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    const id = productIdSchema.parse(req.params.id);
    const { active } = promotionStatusSchema.parse(req.body);
    const promotion = await promotionService.setPromotionActive(id, req.user.branchId, active);
    await writeAudit(req, 'promotion.status_changed', 'promotion', id, { active });
    res.json({ success: true, data: promotion });
  } catch (error) {
    next(error);
  }
}

export async function quotePromotion(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    const query = promotionQuoteSchema.parse(req.body);
    res.json({ success: true, data: await promotionService.quotePromotion(
      req.user.branchId,
      query.subtotal,
      query.coupon_code?.trim() || undefined,
    ) });
  } catch (error) {
    next(error);
  }
}
