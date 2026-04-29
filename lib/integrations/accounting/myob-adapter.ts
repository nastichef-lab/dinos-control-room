import type { IntegrationContext, IntegrationResult } from "../core/types";
import { BaseAccountingAdapter } from "./base-accounting-adapter";

export class MyobAdapter extends BaseAccountingAdapter {
  providerName = "myob";

  constructor(context: IntegrationContext) {
    super(context);
  }

  async testConnection(): Promise<IntegrationResult<{ connected: boolean }>> {
    // TODO: Implement OAuth with MYOB_CLIENT_ID, MYOB_CLIENT_SECRET, and MYOB_REDIRECT_URI.
    return { ok: false, data: { connected: false }, error: "MYOB adapter scaffold ready. OAuth credentials are not configured." };
  }
}
