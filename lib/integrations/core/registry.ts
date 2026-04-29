export const integrationCatalog = [
  { providerName: "oolio", displayName: "Oolio POS", providerType: "pos", authType: "oauth" },
  { providerName: "xero", displayName: "Xero", providerType: "accounting", authType: "oauth" },
  { providerName: "myob", displayName: "MYOB", providerType: "accounting", authType: "oauth" },
  { providerName: "deputy", displayName: "Deputy", providerType: "rostering", authType: "oauth" },
  { providerName: "supplier_email", displayName: "Supplier Email Ordering", providerType: "email", authType: "email_forwarding" },
  { providerName: "csv_import", displayName: "CSV Import", providerType: "csv", authType: "csv_upload" },
  { providerName: "generic_pos", displayName: "Generic POS", providerType: "pos", authType: "csv_upload" },
  { providerName: "generic_accounting", displayName: "Generic Accounting App", providerType: "accounting", authType: "csv_upload" },
  { providerName: "generic_rostering", displayName: "Generic Rostering App", providerType: "rostering", authType: "csv_upload" }
] as const;

export type IntegrationCatalogItem = (typeof integrationCatalog)[number];
