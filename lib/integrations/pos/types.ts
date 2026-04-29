import type { DateRange, IntegrationResult } from "../core/types";

export type DailyRevenue = { date: string; amount: number; notes?: string };
export type PaymentBreakdown = { date: string; cashTotal: number; cardTotal: number; onlineTotal: number; deliveryTotal: number; otherTotal: number };
export type ProductSale = { saleDate: string; itemName: string; quantitySold: number; grossSales: number; netSales: number; taxAmount: number; discountAmount: number; externalItemId?: string };
export type PosAdjustment = { date: string; type: "void" | "refund" | "discount"; amount: number; reason?: string; staffName?: string; externalId?: string };

export interface PosAdapter {
  providerName: string;
  fetchSalesByDateRange(range: DateRange): Promise<IntegrationResult<DailyRevenue[]>>;
  fetchDailyRevenue(date: string): Promise<IntegrationResult<DailyRevenue>>;
  fetchPaymentBreakdown(range: DateRange): Promise<IntegrationResult<PaymentBreakdown[]>>;
  fetchProductSales(range: DateRange): Promise<IntegrationResult<ProductSale[]>>;
  fetchRefunds(range: DateRange): Promise<IntegrationResult<PosAdjustment[]>>;
  fetchVoids(range: DateRange): Promise<IntegrationResult<PosAdjustment[]>>;
  testConnection(): Promise<IntegrationResult<{ connected: boolean }>>;
}
