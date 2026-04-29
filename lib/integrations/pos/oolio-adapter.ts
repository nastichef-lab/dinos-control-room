import type { IntegrationContext, IntegrationResult } from "../core/types";
import { BasePosAdapter } from "./base-pos-adapter";

export class OolioAdapter extends BasePosAdapter {
  providerName = "oolio";

  constructor(context: IntegrationContext) {
    super(context);
  }

  async testConnection(): Promise<IntegrationResult<{ connected: boolean }>> {
    // TODO: Implement once Oolio API credentials, auth flow, and endpoint docs are available.
    return { ok: false, data: { connected: false }, error: "Oolio connection framework ready. API credentials are not configured." };
  }
}
