import type { DateRange, IntegrationContext, IntegrationResult } from "../core/types";
import { BaseAccountingAdapter } from "./base-accounting-adapter";
import type { AccountingBill } from "./types";

export class GenericAccountingCsvAdapter extends BaseAccountingAdapter {
  providerName = "generic_accounting_csv";

  constructor(context: IntegrationContext, private rows: Record<string, string>[] = []) {
    super(context);
  }

  async fetchBills(_range: DateRange): Promise<IntegrationResult<AccountingBill[]>> {
    const data = this.rows.map((row) => ({
      externalBillId: row.external_bill_id,
      billNumber: row.bill_number,
      billDate: row.bill_date,
      dueDate: row.due_date,
      status: row.status ?? "needs_review",
      subtotal: Number(row.subtotal ?? 0),
      taxTotal: Number(row.tax_total ?? 0),
      total: Number(row.total ?? 0),
      currency: row.currency ?? "AUD"
    }));
    return { ok: true, data, recordsImported: data.length };
  }
}
