import { SupabaseClient } from "@supabase/supabase-js";
import {
  AppData,
  AuditLog,
  Budget,
  Checklist,
  ChecklistTask,
  InvoiceImage,
  CsvImportJob,
  EmailOrderLog,
  Integration,
  IntegrationSyncLog,
  InvoiceImport,
  LabourShift,
  LabourShiftAuditLog,
  ManagerLog,
  Recipe,
  RecipeIngredient,
  RevenueEntry,
  Supplier,
  SupplierOrder,
  SupplierOrderLineItem,
  SupplierProduct,
  Venue,
  WasteEntry
} from "./types";

const toNumber = (value: unknown) => Number(value ?? 0);

export async function loadControlRoomData(client: SupabaseClient): Promise<AppData> {
  const [
    venues,
    revenueEntries,
    suppliers,
    supplierProducts,
    supplierOrders,
    supplierOrderLineItems,
    invoiceImages,
    labourShifts,
    labourShiftAuditLogs,
    budgets,
    recipes,
    recipeIngredients,
    wasteEntries,
    checklists,
    checklistTasks,
    managerLogs,
    auditLogs
    , integrations,
    integrationSyncLogs,
    csvImportJobs,
    invoiceImports,
    emailOrderLogs
  ] = await Promise.all([
    client.from("venues").select("*").order("created_at", { ascending: true }),
    client.from("revenue_entries").select("*").order("date", { ascending: false }),
    client.from("suppliers").select("*").order("supplier_name", { ascending: true }),
    client.from("supplier_products").select("*, suppliers(supplier_name)").order("product_name", { ascending: true }),
    client.from("supplier_orders").select("*, suppliers(supplier_name)").order("order_date", { ascending: false }),
    client.from("supplier_order_line_items").select("*, supplier_products(product_name)"),
    client.from("invoice_images").select("*").order("uploaded_at", { ascending: false }),
    client.from("labour_shifts").select("*").order("date", { ascending: false }),
    client.from("labour_shift_audit_logs").select("*").order("changed_at", { ascending: false }),
    client.from("budgets").select("*").order("week_start", { ascending: false }),
    client.from("recipes").select("*").order("dish_name", { ascending: true }),
    client.from("recipe_ingredients").select("*"),
    client.from("waste_entries").select("*").order("date", { ascending: false }),
    client.from("checklists").select("*").order("service_date", { ascending: false }),
    client.from("checklist_tasks").select("*").order("due_time", { ascending: true }),
    client.from("manager_logs").select("*").order("date", { ascending: false }),
    client.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
    client.from("integrations").select("*").order("display_name", { ascending: true }),
    client.from("integration_sync_logs").select("*").order("started_at", { ascending: false }).limit(50),
    client.from("csv_import_jobs").select("*").order("created_at", { ascending: false }).limit(50),
    client.from("invoice_imports").select("*").order("received_at", { ascending: false }).limit(50),
    client.from("email_order_logs").select("*").order("created_at", { ascending: false }).limit(50)
  ]);

  const optionalResults = [auditLogs, integrations, integrationSyncLogs, csvImportJobs, invoiceImports, emailOrderLogs];
  const error = [venues, revenueEntries, suppliers, supplierProducts, supplierOrders, supplierOrderLineItems, invoiceImages, labourShifts, labourShiftAuditLogs, budgets, recipes, recipeIngredients, wasteEntries, checklists, checklistTasks, managerLogs, ...optionalResults].find((result) => result.error && result.error.code !== "42P01")?.error;
  if (error) throw error;

  const mappedChecklists = (checklists.data ?? []).map(mapChecklist);
  const checklistTypeById = new Map(mappedChecklists.map((checklist) => [checklist.id, checklist.checklistType]));
  const mappedIngredients = (recipeIngredients.data ?? []).map(mapRecipeIngredient);
  const ingredientsByRecipeId = new Map<string, RecipeIngredient[]>();
  mappedIngredients.forEach((ingredient) => {
    ingredientsByRecipeId.set(ingredient.recipeId, [...(ingredientsByRecipeId.get(ingredient.recipeId) ?? []), ingredient]);
  });

  return {
    venues: (venues.data ?? []).map(mapVenue),
    revenueEntries: (revenueEntries.data ?? []).map(mapRevenueEntry),
    suppliers: (suppliers.data ?? []).map(mapSupplier),
    supplierProducts: (supplierProducts.data ?? []).map(mapSupplierProduct),
    supplierOrders: (supplierOrders.data ?? []).map(mapSupplierOrder),
    supplierOrderLineItems: (supplierOrderLineItems.data ?? []).map(mapSupplierOrderLineItem),
    invoiceImages: (invoiceImages.data ?? []).map(mapInvoiceImage),
    labourShifts: (labourShifts.data ?? []).map(mapLabourShift),
    labourShiftAuditLogs: (labourShiftAuditLogs.data ?? []).map(mapLabourShiftAuditLog),
    budgets: (budgets.data ?? []).map(mapBudget),
    recipes: (recipes.data ?? []).map((row) => mapRecipe(row, ingredientsByRecipeId.get(row.id) ?? [])),
    wasteEntries: (wasteEntries.data ?? []).map(mapWasteEntry),
    checklists: mappedChecklists,
    checklistTasks: (checklistTasks.data ?? []).map((row) => mapChecklistTask(row, checklistTypeById.get(row.checklist_id) ?? "opening")),
    managerLogs: (managerLogs.data ?? []).map(mapManagerLog),
    auditLogs: (auditLogs.data ?? []).map(mapAuditLog),
    integrations: (integrations.data ?? []).map(mapIntegration),
    integrationSyncLogs: (integrationSyncLogs.data ?? []).map(mapIntegrationSyncLog),
    csvImportJobs: (csvImportJobs.data ?? []).map(mapCsvImportJob),
    invoiceImports: (invoiceImports.data ?? []).map(mapInvoiceImport),
    emailOrderLogs: (emailOrderLogs.data ?? []).map(mapEmailOrderLog)
  };
}

export const mapVenue = (row: any): Venue => ({
  id: row.id,
  name: row.name,
  timezone: row.timezone ?? "Australia/Adelaide",
  labourTargetPct: toNumber(row.labour_target_pct),
  foodCostTargetPct: toNumber(row.food_cost_target_pct),
  weeklyRevenueTarget: toNumber(row.weekly_revenue_target),
  warningThresholdPct: toNumber(row.warning_threshold_pct ?? 5),
  blockThresholdPct: toNumber(row.block_threshold_pct ?? 10)
});

export const mapRevenueEntry = (row: any): RevenueEntry => ({
  id: row.id,
  venueId: row.venue_id,
  date: row.date,
  amount: toNumber(row.current_amount ?? row.amount),
  originalAmount: toNumber(row.original_amount ?? row.amount),
  currentAmount: toNumber(row.current_amount ?? row.amount),
  status: row.status ?? "active",
  editReason: row.edit_reason ?? "",
  voidReason: row.void_reason ?? "",
  editedAt: row.edited_at,
  editedBy: row.edited_by,
  voidedAt: row.voided_at,
  voidedBy: row.voided_by,
  notes: row.notes ?? ""
});

export const mapSupplier = (row: any): Supplier => ({
  id: row.id,
  venueId: row.venue_id,
  supplierName: row.supplier_name,
  contactName: row.contact_name ?? "",
  phone: row.phone ?? "",
  email: row.email ?? "",
  address: row.address ?? "",
  abn: row.abn ?? "",
  paymentTerms: row.payment_terms ?? "",
  deliveryDays: row.delivery_days ?? "",
  accountNumber: row.account_number ?? "",
  notes: row.notes ?? "",
  active: Boolean(row.active),
  createdAt: row.created_at ?? "",
  updatedAt: row.updated_at ?? ""
});

export const mapSupplierProduct = (row: any): SupplierProduct => ({
  id: row.id,
  supplierId: row.supplier_id,
  supplierName: row.suppliers?.supplier_name ?? "",
  productName: row.product_name,
  category: row.category,
  unitType: row.unit_type,
  packSize: row.pack_size ?? "",
  estimatedPrice: toNumber(row.estimated_price),
  lastInvoicePrice: toNumber(row.last_invoice_price),
  priceUpdatedAt: row.price_updated_at,
  active: Boolean(row.active),
  notes: row.notes ?? "",
  lastPurchasedDate: row.last_purchased_date,
  createdAt: row.created_at ?? "",
  updatedAt: row.updated_at ?? ""
});

export const mapSupplierOrder = (row: any): SupplierOrder => ({
  id: row.id,
  venueId: row.venue_id,
  supplierId: row.supplier_id ?? null,
  orderDate: row.order_date,
  expectedDeliveryDate: row.expected_delivery_date,
  invoiceDate: row.invoice_date,
  supplierName: row.suppliers?.supplier_name ?? row.supplier_name ?? "",
  category: row.category ?? "",
  amount: toNumber(row.invoice_received ? row.final_invoice_total : row.estimated_total ?? row.amount),
  invoiceNumber: row.invoice_number ?? "",
  invoiceReceived: Boolean(row.invoice_received),
  estimatedTotal: toNumber(row.estimated_total ?? row.amount),
  finalInvoiceTotal: toNumber(row.final_invoice_total),
  varianceAmount: toNumber(row.variance_amount),
  variancePercentage: toNumber(row.variance_percentage),
  status: row.status ?? "ordered",
  voidReason: row.void_reason ?? "",
  editReason: row.edit_reason ?? "",
  editedAt: row.edited_at,
  editedBy: row.edited_by,
  voidedAt: row.voided_at,
  voidedBy: row.voided_by,
  notes: row.notes ?? "",
  approvalStatus: row.approval_status ?? "APPROVED",
  approvalMessage: row.approval_message ?? ""
});

export const mapSupplierOrderLineItem = (row: any): SupplierOrderLineItem => ({
  id: row.id,
  orderId: row.order_id,
  supplierProductId: row.supplier_product_id,
  productName: row.supplier_products?.product_name ?? row.scanned_product_name ?? "",
  scannedProductName: row.scanned_product_name ?? "",
  quantity: toNumber(row.quantity),
  estimatedUnitPrice: toNumber(row.estimated_unit_price),
  estimatedLineTotal: toNumber(row.estimated_line_total),
  finalUnitPrice: toNumber(row.final_unit_price),
  finalLineTotal: toNumber(row.final_line_total),
  receivedQuantity: toNumber(row.received_quantity),
  status: row.status ?? "active",
  voidReason: row.void_reason ?? "",
  notes: row.notes ?? ""
});

export const mapInvoiceImage = (row: any): InvoiceImage => ({
  id: row.id,
  supplierOrderId: row.supplier_order_id,
  imageUrl: row.image_url,
  uploadedBy: row.uploaded_by,
  uploadedAt: row.uploaded_at,
  ocrStatus: row.ocr_status ?? "pending",
  rawOcrText: row.raw_ocr_text ?? "",
  extractedJson: row.extracted_json ?? {},
  notes: row.notes ?? ""
});

export const mapLabourShift = (row: any): LabourShift => ({
  id: row.id,
  venueId: row.venue_id,
  date: row.date,
  staffName: row.staff_name,
  role: row.role,
  shiftStart: String(row.shift_start).slice(0, 5),
  shiftEnd: String(row.shift_end).slice(0, 5),
  hourlyRate: toNumber(row.hourly_rate),
  totalCost: toNumber(row.total_cost),
  originalTotalCost: toNumber(row.original_total_cost ?? row.total_cost),
  currentTotalCost: toNumber(row.current_total_cost ?? row.total_cost),
  originalNetPaidMinutes: toNumber(row.original_net_paid_minutes ?? row.net_paid_minutes),
  currentNetPaidMinutes: toNumber(row.current_net_paid_minutes ?? row.net_paid_minutes),
  unpaidBreakMinutes: toNumber(row.unpaid_break_minutes),
  paidBreakMinutes: toNumber(row.paid_break_minutes),
  break1Start: row.break_1_start ? String(row.break_1_start).slice(0, 5) : "",
  break1End: row.break_1_end ? String(row.break_1_end).slice(0, 5) : "",
  break2Start: row.break_2_start ? String(row.break_2_start).slice(0, 5) : "",
  break2End: row.break_2_end ? String(row.break_2_end).slice(0, 5) : "",
  grossShiftMinutes: toNumber(row.gross_shift_minutes),
  netPaidMinutes: toNumber(row.net_paid_minutes),
  status: row.status ?? "active",
  editReason: row.edit_reason ?? "",
  voidReason: row.void_reason ?? "",
  editedAt: row.edited_at,
  editedBy: row.edited_by,
  voidedAt: row.voided_at,
  voidedBy: row.voided_by
});

export const mapLabourShiftAuditLog = (row: any): LabourShiftAuditLog => ({
  id: row.id,
  labourShiftId: row.labour_shift_id,
  action: row.action,
  oldValues: row.old_values,
  newValues: row.new_values,
  changedBy: row.changed_by,
  changedAt: row.changed_at,
  reason: row.reason ?? ""
});

export const mapBudget = (row: any): Budget => ({
  id: row.id,
  venueId: row.venue_id,
  weekStart: row.week_start,
  weeklyRevenueTarget: toNumber(row.weekly_revenue_target),
  labourTargetPct: toNumber(row.labour_target_pct),
  foodCostTargetPct: toNumber(row.food_cost_target_pct),
  rent: toNumber(row.rent),
  utilities: toNumber(row.utilities),
  insurance: toNumber(row.insurance),
  marketing: toNumber(row.marketing),
  otherOverheads: toNumber(row.other_overheads)
});

export const mapRecipe = (row: any, ingredients: RecipeIngredient[]): Recipe => ({
  id: row.id,
  venueId: row.venue_id,
  dishName: row.dish_name,
  sellingPrice: toNumber(row.selling_price),
  ingredients,
  status: row.status ?? "active"
});

export const mapRecipeIngredient = (row: any): RecipeIngredient => ({
  id: row.id,
  recipeId: row.recipe_id,
  ingredientName: row.ingredient_name,
  quantity: toNumber(row.quantity),
  unit: row.unit,
  ingredientCost: toNumber(row.ingredient_cost),
  previousCost: toNumber(row.previous_cost),
  costUpdatedAt: row.cost_updated_at,
  status: row.status ?? "active"
});

export const mapWasteEntry = (row: any): WasteEntry => ({
  id: row.id,
  venueId: row.venue_id,
  date: row.date,
  itemWasted: row.item_wasted,
  category: row.category,
  quantity: row.quantity,
  estimatedCost: toNumber(row.estimated_cost),
  status: row.status ?? "active",
  voidReason: row.void_reason ?? "",
  editedAt: row.edited_at,
  editedBy: row.edited_by,
  voidedAt: row.voided_at,
  voidedBy: row.voided_by,
  reason: row.reason,
  staffMember: row.staff_member
});

export const mapChecklist = (row: any): Checklist => ({
  id: row.id,
  venueId: row.venue_id,
  checklistType: row.checklist_type,
  serviceDate: row.service_date
});

export const mapChecklistTask = (row: any, checklistType: Checklist["checklistType"]): ChecklistTask => ({
  id: row.id,
  checklistId: row.checklist_id,
  checklistType,
  taskName: row.task_name,
  assignedRole: row.assigned_role,
  dueTime: String(row.due_time).slice(0, 5),
  completed: Boolean(row.completed),
  managerApproved: Boolean(row.manager_approved)
});

export const mapManagerLog = (row: any): ManagerLog => ({
  id: row.id,
  venueId: row.venue_id,
  date: row.date,
  issueType: row.issue_type,
  note: row.note,
  urgency: row.urgency,
  followUpRequired: Boolean(row.follow_up_required),
  status: row.status ?? "active"
});

export const mapAuditLog = (row: any): AuditLog => ({
  id: row.id,
  organisationId: row.organisation_id,
  userId: row.user_id,
  action: row.action,
  entityType: row.entity_type,
  entityId: row.entity_id,
  oldValues: row.old_values,
  newValues: row.new_values,
  reason: row.reason ?? "",
  createdAt: row.created_at
});

export const mapIntegration = (row: any): Integration => ({
  id: row.id,
  organisationId: row.organisation_id,
  providerName: row.provider_name,
  providerType: row.provider_type,
  status: row.status,
  authType: row.auth_type,
  displayName: row.display_name,
  connectedAt: row.connected_at,
  lastSyncAt: row.last_sync_at,
  lastError: row.last_error,
  settings: row.settings ?? {}
});

export const mapIntegrationSyncLog = (row: any): IntegrationSyncLog => ({
  id: row.id,
  integrationId: row.integration_id,
  organisationId: row.organisation_id,
  syncType: row.sync_type,
  status: row.status,
  startedAt: row.started_at,
  finishedAt: row.finished_at,
  recordsImported: toNumber(row.records_imported),
  recordsUpdated: toNumber(row.records_updated),
  recordsFailed: toNumber(row.records_failed),
  errorMessage: row.error_message
});

export const mapCsvImportJob = (row: any): CsvImportJob => ({
  id: row.id,
  organisationId: row.organisation_id,
  importType: row.import_type,
  status: row.status,
  rowsTotal: toNumber(row.rows_total),
  rowsSuccess: toNumber(row.rows_success),
  rowsFailed: toNumber(row.rows_failed),
  createdAt: row.created_at
});

export const mapInvoiceImport = (row: any): InvoiceImport => ({
  id: row.id,
  organisationId: row.organisation_id,
  source: row.source,
  supplierId: row.supplier_id,
  filename: row.filename,
  fileUrl: row.file_url,
  status: row.status,
  receivedAt: row.received_at,
  errorMessage: row.error_message
});

export const mapEmailOrderLog = (row: any): EmailOrderLog => ({
  id: row.id,
  organisationId: row.organisation_id,
  supplierOrderId: row.supplier_order_id,
  supplierId: row.supplier_id,
  recipientEmail: row.recipient_email,
  subject: row.subject,
  body: row.body,
  status: row.status,
  createdAt: row.created_at
});
