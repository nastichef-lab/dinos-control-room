import type { DateRange, IntegrationContext, IntegrationResult } from "../core/types";
import { BaseRosteringAdapter } from "./base-rostering-adapter";
import type { ExternalShift, ExternalTimesheet } from "./types";

export class GenericRosterCsvAdapter extends BaseRosteringAdapter {
  providerName = "generic_roster_csv";

  constructor(context: IntegrationContext, private rows: Record<string, string>[] = []) {
    super(context);
  }

  async fetchScheduledShifts(_range: DateRange): Promise<IntegrationResult<ExternalShift[]>> {
    const data = this.rows.map((row) => ({
      externalShiftId: row.external_shift_id,
      staffName: row.staff_name,
      role: row.role,
      shiftStart: row.shift_start,
      shiftEnd: row.shift_end,
      unpaidBreakMinutes: Number(row.unpaid_break_minutes ?? 0),
      estimatedCost: Number(row.estimated_cost ?? 0)
    }));
    return { ok: true, data, recordsImported: data.length };
  }

  async fetchTimesheets(_range: DateRange): Promise<IntegrationResult<ExternalTimesheet[]>> {
    const data = this.rows.map((row) => ({
      externalTimesheetId: row.external_timesheet_id,
      staffName: row.staff_name,
      role: row.role,
      shiftStart: row.shift_start,
      shiftEnd: row.shift_end,
      unpaidBreakMinutes: Number(row.unpaid_break_minutes ?? 0),
      hourlyRate: Number(row.hourly_rate ?? 0),
      actualCost: Number(row.actual_cost ?? 0),
      status: row.status ?? "needs_review"
    }));
    return { ok: true, data, recordsImported: data.length };
  }
}
