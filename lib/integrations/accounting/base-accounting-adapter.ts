import type { DateRange, IntegrationContext, IntegrationResult } from "../core/types";
import type { AccountingAdapter, AccountingBill, AccountingBillLine, AccountingContact, ChartAccount } from "./types";

export abstract class BaseAccountingAdapter implements AccountingAdapter {
  abstract providerName: string;

  constructor(protected context: IntegrationContext) {}

  async fetchInvoices(_range: DateRange): Promise<IntegrationResult<AccountingBill[]>> {
    return this.notImplemented("fetchInvoices");
  }

  async fetchBills(_range: DateRange): Promise<IntegrationResult<AccountingBill[]>> {
    return this.notImplemented("fetchBills");
  }

  async fetchContacts(): Promise<IntegrationResult<AccountingContact[]>> {
    return this.notImplemented("fetchContacts");
  }

  async fetchChartOfAccounts(): Promise<IntegrationResult<ChartAccount[]>> {
    return this.notImplemented("fetchChartOfAccounts");
  }

  async pushSupplierBill(_bill: AccountingBill, _lines: AccountingBillLine[]): Promise<IntegrationResult<{ externalBillId: string }>> {
    return this.notImplemented("pushSupplierBill");
  }

  async testConnection(): Promise<IntegrationResult<{ connected: boolean }>> {
    return this.notImplemented("testConnection");
  }

  protected notImplemented<T>(method: string): IntegrationResult<T> {
    return { ok: false, error: `${this.providerName}.${method} is not connected yet. Review imports before saving.` };
  }
}
