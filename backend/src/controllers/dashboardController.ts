import { Request, Response, NextFunction } from 'express';
import * as dashboardService from '../services/dashboardService';
import { parseTimeZone } from '../utils/timeZone';

export async function getDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new Error('Authenticated user context is missing');
    const timeZone = parseTimeZone(req.get('x-time-zone'));
    res.json({ success: true, data: await dashboardService.getDashboard(req.user.branchId, timeZone) });
  } catch (error) {
    next(error);
  }
}
