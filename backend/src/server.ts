import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

import { pool, testDatabaseConnection } from './config/database';

import productRoutes from './routes/productRoutes';
import saleRoutes from './routes/saleRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import settingsRoutes from './routes/settingsRoutes';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/authRoutes';
import { requestLogger } from './middleware/requestLogger';
import { authenticate } from './middleware/auth';
import { runMigrations } from './config/migrations';
import dashboardRoutes from './routes/dashboardRoutes';
import returnRoutes from './routes/returnRoutes';
import purchaseRoutes from './routes/purchaseRoutes';
import reportRoutes from './routes/reportRoutes';
import branchRoutes from './routes/branchRoutes';
import customerRoutes from './routes/customerRoutes';
import promotionRoutes from './routes/promotionRoutes';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5000);
const configuredFrontendOrigins = process.env.FRONTEND_URL
  ?.split(',')
  .map(origin => origin.trim())
  .filter(Boolean);
const frontendOrigins = configuredFrontendOrigins?.flatMap(origin => {
  const localOrigin = origin.match(/^(https?:\/\/)(localhost|127\.0\.0\.1)(:\d+)?$/);
  if (!localOrigin) return [origin];
  const alternateHost = localOrigin[2] === 'localhost' ? '127.0.0.1' : 'localhost';
  return [origin, `${localOrigin[1]}${alternateHost}${localOrigin[3] ?? ''}`];
});

app.use(helmet());
app.use(cors({
  origin: frontendOrigins ?? process.env.FRONTEND_URL,
}));
app.use(express.json());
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

app.use(errorHandler);

async function start() {
  try {
    await runMigrations();
    await testDatabaseConnection();

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start backend:', error);
    process.exit(1);
  }
}


start();