import * as dashboardRepository from '../repositories/dashboardRepository';

export function getDashboard(branchId: number, timeZone: string) {
  return dashboardRepository.getDashboard(branchId, timeZone);
}
