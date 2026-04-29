import type { DateRange, IntegrationContext, IntegrationResult } from "../core/types";
import type { ExternalEmployee, ExternalLeave, ExternalShift, ExternalTimesheet, RosteringAdapter } from "./types";

export abstract class BaseRosteringAdapter implements RosteringAdapter {
  abstract providerName: string;

  constructor(protected context: IntegrationContext) {}

  async fetchEmployees(): Promise<IntegrationResult<ExternalEmployee[]>> {
    return this.notImplemented("fetchEmployees");
  }

  async fetchScheduledShifts(_range: DateRange): Promise<IntegrationResult<ExternalShift[]>> {
    return this.notImplemented("fetchScheduledShifts");
  }

  async fetchTimesheets(_range: DateRange): Promise<IntegrationResult<ExternalTimesheet[]>> {
    return this.notImplemented("fetchTimesheets");
  }

  async fetchLeave(_range: DateRange): Promise<IntegrationResult<ExternalLeave[]>> {
    return this.notImplemented("fetchLeave");
  }

  async testConnection(): Promise<IntegrationResult<{ connected: boolean }>> {
    return this.notImplemented("testConnection");
  }

  protected notImplemented<T>(method: string): IntegrationResult<T> {
    return { ok: false, error: `${this.providerName}.${method} is not connected yet. Use CSV fallback and review before saving.` };
  }
}
