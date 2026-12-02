import { Router } from 'express';
import { authorize, authenticate } from '../middleware/auth';
import { createPromotion, listPromotions, quotePromotion, updatePromotionStatus } from '../controllers/promotionController';

const router = Router();
router.use(authenticate);
router.get('/', authorize('admin', 'manager'), listPromotions);
router.post('/', authorize('admin', 'manager'), createPromotion);
router.patch('/:id/status', authorize('admin', 'manager'), updatePromotionStatus);
router.post('/quote', quotePromotion);

export default router;
