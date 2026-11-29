import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  addCustomerPayment,
  createCustomer,
  getCustomer,
  listCustomerTransactions,
  listCustomers,
  updateCustomer,
} from '../controllers/customerController';

const router = Router();
router.use(authenticate);
router.get('/', listCustomers);
router.post('/', createCustomer);
router.get('/:id', getCustomer);
router.patch('/:id', updateCustomer);
router.post('/:id/payments', addCustomerPayment);
router.get('/:id/transactions', listCustomerTransactions);

export default router;
