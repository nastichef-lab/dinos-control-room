import type { DateRange, IntegrationContext, IntegrationResult } from "../core/types";
import type { DailyRevenue, PaymentBreakdown, PosAdapter, PosAdjustment, ProductSale } from "./types";

export abstract class BasePosAdapter implements PosAdapter {
  abstract providerName: string;

  constructor(protected context: IntegrationContext) {}

  async fetchSalesByDateRange(_range: DateRange): Promise<IntegrationResult<DailyRevenue[]>> {
    return this.notImplemented("fetchSalesByDateRange");
  }

  async fetchDailyRevenue(_date: string): Promise<IntegrationResult<DailyRevenue>> {
    return this.notImplemented("fetchDailyRevenue");
  }

  async fetchPaymentBreakdown(_range: DateRange): Promise<IntegrationResult<PaymentBreakdown[]>> {
    return this.notImplemented("fetchPaymentBreakdown");
  }

  async fetchProductSales(_range: DateRange): Promise<IntegrationResult<ProductSale[]>> {
    return this.notImplemented("fetchProductSales");
  }

  async fetchRefunds(_range: DateRange): Promise<IntegrationResult<PosAdjustment[]>> {
    return this.notImplemented("fetchRefunds");
  }

  async fetchVoids(_range: DateRange): Promise<IntegrationResult<PosAdjustment[]>> {
    return this.notImplemented("fetchVoids");
  }

  async testConnection(): Promise<IntegrationResult<{ connected: boolean }>> {
    return this.notImplemented("testConnection");
  }

  protected notImplemented<T>(method: string): IntegrationResult<T> {
    return { ok: false, error: `${this.providerName}.${method} is not connected yet. Use CSV import fallback for now.` };
  }
}
