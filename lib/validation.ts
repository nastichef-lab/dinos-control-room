import { z } from "zod";

const money = z.coerce.number().min(0, "Must be zero or more");
const pct = z.coerce.number().min(0, "Must be zero or more").max(100, "Must be 100 or less");

export const venueSchema = z.object({
  name: z.string().min(2, "Venue name is required"),
  labourTargetPct: pct,
  foodCostTargetPct: pct,
  weeklyRevenueTarget: money,
  warningThresholdPct: pct,
  blockThresholdPct: pct,
  rent: money.optional(),
  utilities: money.optional(),
  insurance: money.optional(),
  marketing: money.optional(),
  otherOverheads: money.optional()
});

export const revenueSchema = z.object({
  date: z.string().min(1, "Date is required"),
  amount: money,
  notes: z.string().optional().default("")
});

export const supplierOrderSchema = z.object({
  orderDate: z.string().min(1, "Date is required"),
  supplierId: z.string().min(1, "Supplier is required"),
  expectedDeliveryDate: z.string().optional().default(""),
  invoiceDate: z.string().optional().default(""),
  estimatedTotal: money,
  finalInvoiceTotal: money.optional().default(0),
  invoiceNumber: z.string().optional().default(""),
  invoiceReceived: z.coerce.boolean().optional().default(false),
  status: z.enum(["draft", "ordered", "delivered", "invoiced", "voided"]).default("ordered"),
  notes: z.string().optional().default("")
});

export const supplierSchema = z.object({
  supplierName: z.string().min(2, "Supplier name is required"),
  contactName: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  email: z.string().optional().default(""),
  address: z.string().optional().default(""),
  abn: z.string().optional().default(""),
  paymentTerms: z.string().optional().default(""),
  deliveryDays: z.string().optional().default(""),
  accountNumber: z.string().optional().default(""),
  notes: z.string().optional().default(""),
  active: z.coerce.boolean().default(true)
});

export const supplierProductSchema = z.object({
  supplierId: z.string().min(1, "Supplier is required"),
  productName: z.string().min(2, "Product name is required"),
  category: z.enum(["meat", "pita", "dairy", "produce", "packaging", "drinks", "cleaning"]),
  unitType: z.enum(["kg", "g", "litre", "ml", "each", "box", "carton", "bag"]),
  packSize: z.string().optional().default(""),
  estimatedPrice: money,
  notes: z.string().optional().default("")
});

export const labourShiftSchema = z.object({
  date: z.string().min(1, "Date is required"),
  staffName: z.string().min(2, "Staff name is required"),
  role: z.string().min(2, "Role is required"),
  shiftStart: z.string().min(1, "Start time is required"),
  shiftEnd: z.string().min(1, "End time is required"),
  hourlyRate: money,
  unpaidBreakMinutes: z.coerce.number().min(0).default(0),
  paidBreakMinutes: z.coerce.number().min(0).default(0),
  break1Start: z.string().optional().default(""),
  break1End: z.string().optional().default(""),
  break2Start: z.string().optional().default(""),
  break2End: z.string().optional().default("")
});

export const labourVoidSchema = z.object({
  reason: z.string().min(3, "Void reason is required")
});

export const budgetSchema = z.object({
  weekStart: z.string().min(1, "Week start is required"),
  weeklyRevenueTarget: money,
  labourTargetPct: pct,
  foodCostTargetPct: pct,
  rent: money,
  utilities: money,
  insurance: money,
  marketing: money,
  otherOverheads: money
});

export const recipeSchema = z.object({
  dishName: z.string().min(2, "Dish name is required"),
  sellingPrice: money,
  ingredientsText: z.string().min(3, "Add at least one ingredient")
});

export const wasteSchema = z.object({
  date: z.string().min(1, "Date is required"),
  itemWasted: z.string().min(2, "Item is required"),
  category: z.enum(["meat", "pita", "dairy", "produce", "packaging", "drinks", "cleaning"]),
  quantity: z.string().min(1, "Quantity is required"),
  estimatedCost: money,
  reason: z.string().min(2, "Reason is required"),
  staffMember: z.string().min(2, "Staff member is required")
});

export const checklistSchema = z.object({
  checklistType: z.enum(["opening", "closing", "prep", "cleaning", "service"]),
  serviceDate: z.string().min(1, "Service date is required"),
  taskName: z.string().min(2, "Task is required"),
  assignedRole: z.string().min(2, "Assigned role is required"),
  dueTime: z.string().min(1, "Due time is required")
});

export const managerLogSchema = z.object({
  date: z.string().min(1, "Date is required"),
  issueType: z.string().min(2, "Issue type is required"),
  note: z.string().min(3, "Note is required"),
  urgency: z.enum(["low", "medium", "high"]),
  followUpRequired: z.coerce.boolean()
});

export function formatZodError(error: z.ZodError) {
  return error.issues.map((issue) => `${issue.path.join(".") || "field"}: ${issue.message}`).join("; ");
}
