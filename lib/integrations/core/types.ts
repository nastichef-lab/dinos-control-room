export type IntegrationProviderType = "pos" | "accounting" | "rostering" | "supplier" | "email" | "csv" | "other";
export type IntegrationStatus = "disconnected" | "connected" | "error" | "paused";

export type IntegrationResult<T> = {
  ok: boolean;
  data?: T;
  error?: string;
  recordsImported?: number;
  recordsUpdated?: number;
  recordsFailed?: number;
};

export type IntegrationContext = {
  organisationId: string;
  integrationId?: string;
  venueId?: string;
  settings?: Record<string, unknown>;
};

export type DateRange = {
  from: string;
  to: string;
};
