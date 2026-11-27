import * as reportRepository from '../repositories/reportRepository';
import { ReportQuery } from '../schemas/reportSchema';

export function getManagementReports(branchId: number, query: ReportQuery, timeZone: string) {
    return reportRepository.getManagementReports(branchId, query, timeZone);
}