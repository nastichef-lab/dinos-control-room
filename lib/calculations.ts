import { Budget, InvoiceImage, LabourShift, Recipe, RevenueEntry, SupplierOrder, SupplierProduct, Venue, WasteEntry } from "./types";

export const money = (value: number) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(value || 0);

export const pct = (value: number) => `${Number.isFinite(value) ? value.toFixed(1) : "0.0"}%`;
export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function weekStart(date = new Date()) {
  const copy = new Date(date);
  const day = copy.getDay() || 7;
  copy.setDate(copy.getDate() - day + 1);
  return copy.toISOString().slice(0, 10);
}

export function isInCurrentWeek(dateString: string) {
  return dateString >= weekStart();
}

export function isInCurrentMonth(dateString: string) {
  return dateString.slice(0, 7) === new Date().toISOString().slice(0, 7);
}

export function currentWeekRevenue(entries: RevenueEntry[]) {
  return sum(entries.filter((entry) => isInCurrentWeek(entry.date) && entry.status !== "voided").map((entry) => entry.currentAmount ?? entry.amount));
}

export function currentMonthRevenue(entries: RevenueEntry[]) {
  return sum(entries.filter((entry) => isInCurrentMonth(entry.date) && entry.status !== "voided").map((entry) => entry.currentAmount ?? entry.amount));
}

export function shiftHours(shift: Pick<LabourShift, "shiftStart" | "shiftEnd">) {
  const [startHour, startMinute] = shift.shiftStart.split(":").map(Number);
  const [endHour, endMinute] = shift.shiftEnd.split(":").map(Number);
  const start = startHour + startMinute / 60;
  const end = endHour + endMinute / 60;
  return Math.max(end - start, 0);
}

export function shiftMinutes(shift: Pick<LabourShift, "shiftStart" | "shiftEnd">) {
  return shiftHours(shift) * 60;
}

export function calculateLabourCost(shift: Pick<LabourShift, "shiftStart" | "shiftEnd" | "hourlyRate"> & { unpaidBreakMinutes?: number }) {
  // Formula: paid hours = gross shift minutes - unpaid break minutes; cost = paid hours x hourly rate.
  const netPaidMinutes = Math.max(shiftMinutes(shift) - (shift.unpaidBreakMinutes ?? 0), 0);
  return (netPaidMinutes / 60) * shift.hourlyRate;
}

export function supplierOrderSpend(order: SupplierOrder) {
  if (order.status === "voided") return 0;
  // Formula: before invoice, use estimated total; after invoice, use final invoice total.
  return order.invoiceReceived ? order.finalInvoiceTotal : order.estimatedTotal || order.amount;
}

export function orderVariance(estimatedTotal: number, finalInvoiceTotal: number) {
  const varianceAmount = finalInvoiceTotal - estimatedTotal;
  const variancePercentage = estimatedTotal ? (varianceAmount / estimatedTotal) * 100 : 0;
  return { varianceAmount, variancePercentage };
}

export function recipePortionCost(recipe: Recipe) {
  // Formula: sum of ingredient costs for one sellable portion.
  return sum(recipe.ingredients.map((ingredient) => ingredient.ingredientCost));
}

export function recipeMargin(recipe: Recipe) {
  const portionCost = recipePortionCost(recipe);
  const grossProfit = recipe.sellingPrice - portionCost;
  return {
    portionCost,
    grossProfit,
    grossMarginPct: recipe.sellingPrice ? (grossProfit / recipe.sellingPrice) * 100 : 0
  };
}

export function activeBudget(budgets: Budget[], venue?: Venue) {
  const sorted = [...budgets].sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  return sorted[0] ?? {
    id: "",
    venueId: venue?.id ?? "",
    weekStart: weekStart(),
    weeklyRevenueTarget: venue?.weeklyRevenueTarget ?? 0,
    labourTargetPct: venue?.labourTargetPct ?? 0,
    foodCostTargetPct: venue?.foodCostTargetPct ?? 0,
    rent: 0,
    utilities: 0,
    insurance: 0,
    marketing: 0,
    otherOverheads: 0
  };
}

export function dashboardMetrics(
  revenueEntries: RevenueEntry[],
  supplierOrders: SupplierOrder[],
  labourShifts: LabourShift[],
  budget: Budget,
  wasteEntries: WasteEntry[]
) {
  const activeRevenueEntries = revenueEntries.filter((entry) => entry.status !== "voided");
  const latestRevenue = [...activeRevenueEntries].sort((a, b) => b.date.localeCompare(a.date))[0]?.amount || 0;
  const weeklyRevenue = currentWeekRevenue(revenueEntries);
  const monthlyRevenue = currentMonthRevenue(revenueEntries);
  const weeklySupplierOrders = supplierOrders.filter((order) => isInCurrentWeek(order.orderDate) && order.status !== "voided");
  const weeklyLabourShifts = labourShifts.filter((shift) => isInCurrentWeek(shift.date) && shift.status !== "voided");
  const weeklyWasteEntries = wasteEntries.filter((entry) => isInCurrentWeek(entry.date) && entry.status !== "voided");
  const supplierSpend = sum(weeklySupplierOrders.map(supplierOrderSpend));
  const labourSpend = sum(weeklyLabourShifts.map((shift) => shift.totalCost || calculateLabourCost(shift)));
  const grossLabourMinutes = sum(weeklyLabourShifts.map((shift) => shift.grossShiftMinutes || shiftMinutes(shift)));
  const netPaidMinutes = sum(weeklyLabourShifts.map((shift) => shift.netPaidMinutes || Math.max(shiftMinutes(shift) - shift.unpaidBreakMinutes, 0)));
  const unpaidBreakMinutes = sum(weeklyLabourShifts.map((shift) => shift.unpaidBreakMinutes));
  const voidedRevenue = sum(revenueEntries.filter((entry) => isInCurrentWeek(entry.date) && entry.status === "voided").map((entry) => entry.currentAmount || entry.amount));
  const voidedSupplierSpend = sum(supplierOrders.filter((order) => isInCurrentWeek(order.orderDate) && order.status === "voided").map((order) => order.invoiceReceived ? order.finalInvoiceTotal : order.estimatedTotal || order.amount));
  const voidedLabourCost = sum(labourShifts.filter((shift) => isInCurrentWeek(shift.date) && shift.status === "voided").map((shift) => shift.totalCost || calculateLabourCost(shift)));
  const voidedWaste = sum(wasteEntries.filter((entry) => isInCurrentWeek(entry.date) && entry.status === "voided").map((entry) => entry.estimatedCost));
  const voidedLabourShifts = labourShifts.filter((shift) => isInCurrentWeek(shift.date) && shift.status === "voided").length;
  const pendingSupplierInvoices = supplierOrders.filter((order) => order.status !== "voided" && !order.invoiceReceived).length;
  const invoiceVarianceThisWeek = sum(weeklySupplierOrders.map((order) => order.varianceAmount));
  const wasteSpend = sum(weeklyWasteEntries.map((entry) => entry.estimatedCost));
  const foodCostPct = weeklyRevenue ? (supplierSpend / weeklyRevenue) * 100 : 0;
  const labourPct = weeklyRevenue ? (labourSpend / weeklyRevenue) * 100 : 0;
  const foodBudget = budget.weeklyRevenueTarget * (budget.foodCostTargetPct / 100);
  const labourBudget = budget.weeklyRevenueTarget * (budget.labourTargetPct / 100);
  const overheads = budget.rent + budget.utilities + budget.insurance + budget.marketing + budget.otherOverheads;
  // Projected weekly profit: current/target revenue minus controllable food, labour, waste, and fixed overheads.
  const projectedWeeklyProfit = Math.max(weeklyRevenue, budget.weeklyRevenueTarget) - supplierSpend - labourSpend - wasteSpend - overheads;
  // Break-even: fixed overheads divided by the margin left after target food and labour percentages.
  const breakEvenPoint = overheads / Math.max(1 - (budget.foodCostTargetPct + budget.labourTargetPct) / 100, 0.01);

  return {
    latestRevenue,
    weeklyRevenue,
    monthlyRevenue,
    supplierSpend,
    labourSpend,
    grossLabourHours: grossLabourMinutes / 60,
    paidLabourHours: netPaidMinutes / 60,
    unpaidBreakMinutes,
    voidedRevenue,
    voidedSupplierSpend,
    voidedLabourCost,
    voidedWaste,
    voidedLabourShifts,
    pendingSupplierInvoices,
    invoiceVarianceThisWeek,
    wasteSpend,
    foodCostPct,
    labourPct,
    foodBudgetRemaining: foodBudget - supplierSpend,
    labourBudgetRemaining: labourBudget - labourSpend,
    projectedWeeklyProfit,
    breakEvenPoint,
    overheads
  };
}

export function invoiceMetrics(invoiceImages: InvoiceImage[], supplierProducts: SupplierProduct[]) {
  const scannedInvoicesNeedingReview = invoiceImages.filter((image) => image.ocrStatus === "needs_review" || image.ocrStatus === "pending").length;
  const priceIncreasesDetected = supplierProducts.filter((product) => product.lastInvoicePrice > product.estimatedPrice && product.estimatedPrice > 0).length;
  return { scannedInvoicesNeedingReview, priceIncreasesDetected };
}

export function forecastWeeklyRevenue(entries: RevenueEntry[], budget: Budget) {
  const weeklyRevenue = currentWeekRevenue(entries);
  // MVP forecast: use current weekly run-rate when sales exist, otherwise owner weekly target.
  return weeklyRevenue > 0 ? Math.max(weeklyRevenue, budget.weeklyRevenueTarget) : budget.weeklyRevenueTarget;
}

export function orderDecision(
  orderAmount: number,
  currentWeeklyRevenue: number,
  forecastRevenue: number,
  currentSupplierSpend: number,
  targetFoodPct: number,
  warningThresholdPct = 5,
  blockThresholdPct = 10
) {
  const revenueBase = Math.max(currentWeeklyRevenue, forecastRevenue);
  const foodBudget = revenueBase * (targetFoodPct / 100);
  const remainingBeforeOrder = foodBudget - currentSupplierSpend;
  const remainingAfterOrder = remainingBeforeOrder - orderAmount;
  const overspendPct = foodBudget ? (Math.abs(Math.min(remainingAfterOrder, 0)) / foodBudget) * 100 : 100;

  if (remainingAfterOrder >= 0) {
    return {
      status: "APPROVED" as const,
      message: "Order stays inside the weekly food budget.",
      foodBudget,
      remainingBeforeOrder,
      remainingAfterOrder
    };
  }

  if (overspendPct <= warningThresholdPct || overspendPct < blockThresholdPct) {
    return {
      status: "WARNING" as const,
      message: "Order exceeds target slightly. Manager should trim, delay, or add notes.",
      foodBudget,
      remainingBeforeOrder,
      remainingAfterOrder
    };
  }

  return {
    status: overspendPct >= blockThresholdPct ? ("BLOCKED" as const) : ("WARNING" as const),
    message: overspendPct >= blockThresholdPct ? "Owner approval required before placing this supplier order." : "Order exceeds target slightly. Manager should trim, delay, or add notes.",
    foodBudget,
    remainingBeforeOrder,
    remainingAfterOrder
  };
}
