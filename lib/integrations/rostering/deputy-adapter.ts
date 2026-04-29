import type { IntegrationContext, IntegrationResult } from "../core/types";
import { BaseRosteringAdapter } from "./base-rostering-adapter";

export class DeputyAdapter extends BaseRosteringAdapter {
  providerName = "deputy";

  constructor(context: IntegrationContext) {
    super(context);
  }

  async testConnection(): Promise<IntegrationResult<{ connected: boolean }>> {
    // TODO: Implement OAuth with DEPUTY_CLIENT_ID, DEPUTY_CLIENT_SECRET, and DEPUTY_REDIRECT_URI.
    return { ok: false, data: { connected: false }, error: "Deputy adapter scaffold ready. OAuth credentials are not configured." };
  }
}
