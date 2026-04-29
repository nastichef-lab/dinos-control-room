import type { DateRange, IntegrationContext, IntegrationResult } from "../core/types";
import { BasePosAdapter } from "./base-pos-adapter";
import type { DailyRevenue } from "./types";

export class GenericPosCsvAdapter extends BasePosAdapter {
  providerName = "generic_pos_csv";

  constructor(context: IntegrationContext, private rows: Record<string, string>[] = []) {
    super(context);
  }

  async fetchSalesByDateRange(_range: DateRange): Promise<IntegrationResult<DailyRevenue[]>> {
    const data = this.rows.map((row) => ({ date: row.date, amount: Number(row.amount || row.net_sales || 0), notes: row.notes ?? "Imported from POS CSV" }));
    return { ok: true, data, recordsImported: data.length };
  }
}
