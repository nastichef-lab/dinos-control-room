import type { DateRange, IntegrationResult } from "../core/types";

export type AccountingContact = { externalContactId: string; name: string; email?: string; phone?: string; taxNumber?: string };
export type AccountingBill = { externalBillId?: string; billNumber: string; billDate?: string; dueDate?: string; status: string; subtotal: number; taxTotal: number; total: number; currency: string };
export type AccountingBillLine = { description: string; quantity: number; unitPrice: number; taxAmount: number; lineTotal: number; accountCode?: string };
export type ChartAccount = { code: string; name: string; type?: string };

export interface AccountingAdapter {
  providerName: string;
  fetchInvoices(range: DateRange): Promise<IntegrationResult<AccountingBill[]>>;
  fetchBills(range: DateRange): Promise<IntegrationResult<AccountingBill[]>>;
  fetchContacts(): Promise<IntegrationResult<AccountingContact[]>>;
  fetchChartOfAccounts(): Promise<IntegrationResult<ChartAccount[]>>;
  pushSupplierBill(bill: AccountingBill, lines: AccountingBillLine[]): Promise<IntegrationResult<{ externalBillId: string }>>;
  testConnection(): Promise<IntegrationResult<{ connected: boolean }>>;
}
