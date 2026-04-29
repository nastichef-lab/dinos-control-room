import type { IntegrationContext, IntegrationResult } from "../core/types";
import { BaseAccountingAdapter } from "./base-accounting-adapter";

export class XeroAdapter extends BaseAccountingAdapter {
  providerName = "xero";

  constructor(context: IntegrationContext) {
    super(context);
  }

  async testConnection(): Promise<IntegrationResult<{ connected: boolean }>> {
    // TODO: Implement OAuth with XERO_CLIENT_ID, XERO_CLIENT_SECRET, and XERO_REDIRECT_URI.
    return { ok: false, data: { connected: false }, error: "Xero adapter scaffold ready. OAuth credentials are not configured." };
  }
}
