import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { pool } from './config/database';
import { authenticate } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import authRoutes from './routes/authRoutes';
import branchRoutes from './routes/branchRoutes';
import customerRoutes from './routes/customerRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import productRoutes from './routes/productRoutes';
import promotionRoutes from './routes/promotionRoutes';
import purchaseRoutes from './routes/purchaseRoutes';
import reportRoutes from './routes/reportRoutes';
import returnRoutes from './routes/returnRoutes';
import saleRoutes from './routes/saleRoutes';
import settingsRoutes from './routes/settingsRoutes';
import { AppError } from './utils/AppError';

function getAllowedOrigins(): string[] {
  return (process.env.FRONTEND_URL ?? '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
    .flatMap(origin => {
      const localOrigin = origin.match(/^(https?:\/\/)(localhost|127\.0\.0\.1)(:\d+)?$/);
      if (!localOrigin) return [origin];
      const alternateHost = localOrigin[2] === 'localhost' ? '127.0.0.1' : 'localhost';
      return [origin, `${localOrigin[1]}${alternateHost}${localOrigin[3] ?? ''}`];
    });
}

export function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError(403, 'Origin is not allowed'));
    },
  }));
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({
        status: 'OK',
        database: 'connected',
        application: 'Supermarket POS',
      });
    } catch {
      res.status(503).json({
        status: 'ERROR',
        database: 'disconnected',
      });
    }
  });

  app.use('/api/products', productRoutes);
  app.use('/api/sales', saleRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/settings', authenticate, settingsRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/returns', returnRoutes);
  app.use('/api/purchases', purchaseRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/branches', branchRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/promotions', promotionRoutes);

  app.use((_req, _res, next) => next(new AppError(404, 'Route not found')));
  app.use(errorHandler);

  return app;
}
