import type { DateRange, IntegrationResult } from "../core/types";

export type ExternalEmployee = { externalStaffId: string; name: string; email?: string; role?: string; active: boolean };
export type ExternalShift = { externalShiftId?: string; staffName: string; role?: string; shiftStart: string; shiftEnd: string; unpaidBreakMinutes: number; estimatedCost?: number };
export type ExternalTimesheet = ExternalShift & { externalTimesheetId?: string; hourlyRate: number; actualCost: number; status: string };
export type ExternalLeave = { externalStaffId: string; from: string; to: string; type: string };

export interface RosteringAdapter {
  providerName: string;
  fetchEmployees(): Promise<IntegrationResult<ExternalEmployee[]>>;
  fetchScheduledShifts(range: DateRange): Promise<IntegrationResult<ExternalShift[]>>;
  fetchTimesheets(range: DateRange): Promise<IntegrationResult<ExternalTimesheet[]>>;
  fetchLeave(range: DateRange): Promise<IntegrationResult<ExternalLeave[]>>;
  testConnection(): Promise<IntegrationResult<{ connected: boolean }>>;
}
