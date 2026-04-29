export type Role = "owner" | "business_partner" | "general_manager" | "kitchen_manager" | "floor_manager" | "manager" | "staff";
export type RecordStatus = "active" | "edited" | "voided";

export type SupplierCategory = "meat" | "pita" | "dairy" | "produce" | "packaging" | "drinks" | "cleaning";
export type SupplierProductUnit = "kg" | "g" | "litre" | "ml" | "each" | "box" | "carton" | "bag";
export type ChecklistType = "opening" | "closing" | "prep" | "cleaning" | "service";
export type OrderApprovalStatus = "APPROVED" | "WARNING" | "BLOCKED";
export type SupplierOrderStatus = "draft" | "ordered" | "delivered" | "invoiced" | "voided";
export type LabourShiftStatus = "active" | "edited" | "voided";
export type InvoiceOcrStatus = "pending" | "processed" | "failed" | "needs_review";
export type IntegrationProviderType = "pos" | "accounting" | "rostering" | "supplier" | "email" | "csv" | "other";
export type IntegrationStatus = "disconnected" | "connected" | "error" | "paused";

export type Venue = {
  id: string;
  name: string;
  timezone: string;
  labourTargetPct: number;
  foodCostTargetPct: number;
  weeklyRevenueTarget: number;
  warningThresholdPct: number;
  blockThresholdPct: number;
};

export type UserProfile = {
  id: string;
  venueId: string | null;
  fullName: string | null;
  role: Role;
};

export type RevenueEntry = {
  id: string;
  venueId: string;
  date: string;
  amount: number;
  originalAmount: number;
  currentAmount: number;
  status: RecordStatus;
  editReason: string;
  voidReason: string;
  editedAt: string | null;
  editedBy: string | null;
  voidedAt: string | null;
  voidedBy: string | null;
  notes: string;
};

export type Supplier = {
  id: string;
  venueId: string;
  supplierName: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  abn: string;
  paymentTerms: string;
  deliveryDays: string;
  accountNumber: string;
  notes: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SupplierProduct = {
  id: string;
  supplierId: string;
  supplierName: string;
  productName: string;
  category: SupplierCategory;
  unitType: SupplierProductUnit;
  packSize: string;
  estimatedPrice: number;
  lastInvoicePrice: number;
  priceUpdatedAt: string | null;
  active: boolean;
  notes: string;
  lastPurchasedDate: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SupplierOrder = {
  id: string;
  venueId: string;
  supplierId: string | null;
  orderDate: string;
  expectedDeliveryDate: string | null;
  invoiceDate: string | null;
  supplierName: string;
  category: SupplierCategory | "";
  amount: number;
  invoiceNumber: string;
  invoiceReceived: boolean;
  estimatedTotal: number;
  finalInvoiceTotal: number;
  varianceAmount: number;
  variancePercentage: number;
  status: SupplierOrderStatus;
  voidReason: string;
  editReason: string;
  editedAt: string | null;
  editedBy: string | null;
  voidedAt: string | null;
  voidedBy: string | null;
  notes: string;
  approvalStatus: OrderApprovalStatus;
  approvalMessage: string;
};

export type SupplierOrderLineItem = {
  id: string;
  orderId: string;
  supplierProductId: string | null;
  productName: string;
  scannedProductName: string;
  quantity: number;
  estimatedUnitPrice: number;
  estimatedLineTotal: number;
  finalUnitPrice: number;
  finalLineTotal: number;
  receivedQuantity: number;
  status: RecordStatus;
  voidReason: string;
  notes: string;
};

export type InvoiceImage = {
  id: string;
  supplierOrderId: string | null;
  imageUrl: string;
  uploadedBy: string | null;
  uploadedAt: string;
  ocrStatus: InvoiceOcrStatus;
  rawOcrText: string;
  extractedJson: Record<string, unknown>;
  notes: string;
};

export type LabourShift = {
  id: string;
  venueId: string;
  date: string;
  staffName: string;
  role: string;
  shiftStart: string;
  shiftEnd: string;
  hourlyRate: number;
  totalCost: number;
  originalTotalCost: number;
  currentTotalCost: number;
  originalNetPaidMinutes: number;
  currentNetPaidMinutes: number;
  unpaidBreakMinutes: number;
  paidBreakMinutes: number;
  break1Start: string;
  break1End: string;
  break2Start: string;
  break2End: string;
  grossShiftMinutes: number;
  netPaidMinutes: number;
  status: LabourShiftStatus;
  editReason: string;
  voidReason: string;
  editedAt: string | null;
  editedBy: string | null;
  voidedAt: string | null;
  voidedBy: string | null;
};

export type LabourShiftAuditLog = {
  id: string;
  labourShiftId: string;
  action: "created" | "edited" | "voided";
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  changedBy: string | null;
  changedAt: string;
  reason: string;
};

export type Budget = {
  id: string;
  venueId: string;
  weekStart: string;
  weeklyRevenueTarget: number;
  labourTargetPct: number;
  foodCostTargetPct: number;
  rent: number;
  utilities: number;
  insurance: number;
  marketing: number;
  otherOverheads: number;
};

export type RecipeIngredient = {
  id: string;
  recipeId: string;
  ingredientName: string;
  quantity: number;
  unit: "g" | "ml" | "unit";
  ingredientCost: number;
  previousCost: number;
  costUpdatedAt: string | null;
  status: RecordStatus;
};

export type Recipe = {
  id: string;
  venueId: string;
  dishName: string;
  sellingPrice: number;
  ingredients: RecipeIngredient[];
  status: RecordStatus;
};

export type WasteEntry = {
  id: string;
  venueId: string;
  date: string;
  itemWasted: string;
  category: SupplierCategory;
  quantity: string;
  estimatedCost: number;
  status: RecordStatus;
  voidReason: string;
  editedAt: string | null;
  editedBy: string | null;
  voidedAt: string | null;
  voidedBy: string | null;
  reason: string;
  staffMember: string;
};

export type Checklist = {
  id: string;
  venueId: string;
  checklistType: ChecklistType;
  serviceDate: string;
};

export type ChecklistTask = {
  id: string;
  checklistId: string;
  checklistType: ChecklistType;
  taskName: string;
  assignedRole: string;
  dueTime: string;
  completed: boolean;
  managerApproved: boolean;
};

export type ManagerLog = {
  id: string;
  venueId: string;
  date: string;
  issueType: string;
  note: string;
  urgency: "low" | "medium" | "high";
  followUpRequired: boolean;
  status: RecordStatus;
};

export type AuditLog = {
  id: string;
  organisationId: string;
  userId: string | null;
  action: "created" | "edited" | "voided";
  entityType: string;
  entityId: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  reason: string;
  createdAt: string;
};

export type Integration = {
  id: string;
  organisationId: string;
  providerName: string;
  providerType: IntegrationProviderType;
  status: IntegrationStatus;
  authType: "oauth" | "api_key" | "email_forwarding" | "csv_upload" | "manual";
  displayName: string;
  connectedAt: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
  settings: Record<string, unknown>;
};

export type IntegrationSyncLog = {
  id: string;
  integrationId: string | null;
  organisationId: string;
  syncType: string;
  status: "success" | "failed" | "partial";
  startedAt: string;
  finishedAt: string | null;
  recordsImported: number;
  recordsUpdated: number;
  recordsFailed: number;
  errorMessage: string | null;
};

export type CsvImportJob = {
  id: string;
  organisationId: string;
  importType: string;
  status: "uploaded" | "mapped" | "imported" | "failed";
  rowsTotal: number;
  rowsSuccess: number;
  rowsFailed: number;
  createdAt: string;
};

export type InvoiceImport = {
  id: string;
  organisationId: string;
  source: "upload" | "email_forward" | "gmail" | "outlook";
  supplierId: string | null;
  filename: string;
  fileUrl: string;
  status: "pending" | "processed" | "failed" | "needs_review";
  receivedAt: string;
  errorMessage: string | null;
};

export type EmailOrderLog = {
  id: string;
  organisationId: string;
  supplierOrderId: string | null;
  supplierId: string | null;
  recipientEmail: string;
  subject: string;
  body: string;
  status: "draft" | "copied" | "sent" | "failed";
  createdAt: string;
};

export type AppData = {
  venues: Venue[];
  revenueEntries: RevenueEntry[];
  suppliers: Supplier[];
  supplierProducts: SupplierProduct[];
  supplierOrders: SupplierOrder[];
  supplierOrderLineItems: SupplierOrderLineItem[];
  invoiceImages: InvoiceImage[];
  labourShifts: LabourShift[];
  labourShiftAuditLogs: LabourShiftAuditLog[];
  budgets: Budget[];
  recipes: Recipe[];
  wasteEntries: WasteEntry[];
  checklists: Checklist[];
  checklistTasks: ChecklistTask[];
  managerLogs: ManagerLog[];
  auditLogs: AuditLog[];
  integrations: Integration[];
  integrationSyncLogs: IntegrationSyncLog[];
  csvImportJobs: CsvImportJob[];
  invoiceImports: InvoiceImport[];
  emailOrderLogs: EmailOrderLog[];
};
