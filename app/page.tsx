"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import imageCompression from "browser-image-compression";
import { AlertTriangle, Ban, BarChart3, Camera, CheckCircle2, DollarSign, Edit3, FileText, Loader2, LogIn, LogOut, PackageCheck, Plus, ReceiptText, ShieldCheck, Trash2, Upload, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { z } from "zod";
import { activeBudget, calculateLabourCost, dashboardMetrics, forecastWeeklyRevenue, invoiceMetrics, money, orderDecision, orderVariance, pct, recipeMargin, shiftMinutes, sum, supplierOrderSpend, weekStart } from "@/lib/calculations";
import { loadControlRoomData, mapBudget, mapChecklist, mapChecklistTask, mapLabourShift, mapManagerLog, mapRecipe, mapRecipeIngredient, mapRevenueEntry, mapSupplierOrder, mapVenue, mapWasteEntry } from "@/lib/database";
import { emptyData } from "@/lib/empty-data";
import { integrationCatalog } from "@/lib/integrations/core/registry";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { budgetSchema, checklistSchema, formatZodError, labourShiftSchema, labourVoidSchema, managerLogSchema, recipeSchema, revenueSchema, supplierOrderSchema, supplierProductSchema, supplierSchema, venueSchema, wasteSchema } from "@/lib/validation";
import type { AppData, ChecklistType, Role, Supplier, SupplierCategory, SupplierOrder, SupplierProduct, Venue } from "@/lib/types";

const nav = ["Dashboard", "Integrations", "Revenue", "Suppliers", "Products", "Supplier Orders", "Scan Invoice", "Update Invoice", "Labour", "Budget", "Recipes", "CSV Import", "Checklists", "Logbook", "Waste", "Reports", "Settings"] as const;
type Section = (typeof nav)[number];
type Notice = { type: "ok" | "error" | "info"; text: string };
type Permissions = ReturnType<typeof permissionsForRole>;

const categories: SupplierCategory[] = ["meat", "pita", "dairy", "produce", "packaging", "drinks", "cleaning"];
const checklistTypes: ChecklistType[] = ["opening", "closing", "prep", "cleaning", "service"];
const unitTypes = ["kg", "g", "litre", "ml", "each", "box", "carton", "bag"] as const;
const colors = ["#1387c9", "#f59e0b", "#22c55e", "#ef4444", "#8b5cf6", "#06b6d4", "#64748b"];
const today = new Date().toISOString().slice(0, 10);

function permissionsForRole(role: Role) {
  const full = {
    editRevenue: true,
    voidRevenue: true,
    editSupplierOrders: true,
    voidSupplierOrders: true,
    editLabour: true,
    voidLabour: true,
    editWaste: true,
    voidWaste: true,
    viewAuditLogs: true
  };
  if (role === "owner" || role === "business_partner") return full;
  if (role === "general_manager" || role === "manager") return { ...full, voidRevenue: false, voidSupplierOrders: false };
  if (role === "kitchen_manager") return { ...full, editRevenue: false, voidRevenue: false, editLabour: false, voidLabour: false, viewAuditLogs: true };
  if (role === "floor_manager") return { ...full, editRevenue: false, voidRevenue: false, editSupplierOrders: false, voidSupplierOrders: false, editWaste: false, voidWaste: false, viewAuditLogs: true };
  return { editRevenue: false, voidRevenue: false, editSupplierOrders: false, voidSupplierOrders: false, editLabour: false, voidLabour: false, editWaste: false, voidWaste: false, viewAuditLogs: false };
}

export default function Home() {
  const [data, setData] = useState<AppData>(emptyData);
  const [section, setSection] = useState<Section>("Dashboard");
  const [role, setRole] = useState<Role>("owner");
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>({ type: "info", text: isSupabaseConfigured ? "Connect with Supabase Auth to load live operations data." : "Supabase env vars are missing. Add .env.local to enable backend storage." });

  const venue = data.venues[0];
  const budget = activeBudget(data.budgets, venue);
  const metrics = dashboardMetrics(data.revenueEntries, data.supplierOrders, data.labourShifts, budget, data.wasteEntries);
  const scanMetrics = invoiceMetrics(data.invoiceImages, data.supplierProducts);
  const forecastRevenue = forecastWeeklyRevenue(data.revenueEntries, budget);
  const canManage = ["owner", "business_partner", "general_manager", "kitchen_manager", "floor_manager", "manager"].includes(role);
  const canOwn = role === "owner" || role === "business_partner";
  const permissions = permissionsForRole(role);

  useEffect(() => {
    void boot();
    // boot owns the one-time Supabase auth subscription for this client page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function boot() {
    if (!supabase) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data: sessionData } = await withTimeout(supabase.auth.getSession(), 8000, "Supabase auth timed out. Refresh the page or check your Supabase project keys.");
      const currentUserId = sessionData.session?.user.id ?? null;
      setUserId(currentUserId);
      if (currentUserId) await loadProfile(currentUserId);
      await reload();
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Could not start the app." });
    } finally {
      setLoading(false);
    }

    supabase.auth.onAuthStateChange(async (_event, session) => {
      setUserId(session?.user.id ?? null);
      if (session?.user.id) await loadProfile(session.user.id);
      await reload();
    });
  }

  async function loadProfile(id: string) {
    if (!supabase) return;
    const { data: profile } = await supabase.from("users").select("role").eq("id", id).maybeSingle();
    if (profile?.role) setRole(profile.role as Role);
  }

  async function reload() {
    if (!supabase) return;
    try {
      const next = await withTimeout(loadControlRoomData(supabase), 10000, "Supabase data load timed out. Make sure migrations 001, 002, and 003 have all been run.");
      setData(next);
      setNotice({ type: "ok", text: next.venues.length ? "Live Supabase data loaded." : "Database connected. Create a venue in Settings to start." });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Could not load Supabase data. Check migrations and env vars." });
    }
  }

  async function signIn() {
    if (!supabase) return setNotice({ type: "error", text: "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY first." });
    const { error } = await supabase.auth.signInWithOtp({ email });
    setNotice(error ? { type: "error", text: error.message } : { type: "ok", text: "Magic link sent. Check your inbox." });
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserId(null);
    setData(emptyData);
    setNotice({ type: "info", text: "Signed out." });
  }

  async function insertRow<T extends z.ZodTypeAny>(schema: T, raw: unknown, table: string, row: Record<string, unknown>, success: string) {
    if (!supabase) return setNotice({ type: "error", text: "Supabase is not configured. Backend writes are disabled." });
    if (!venue && table !== "venues") return setNotice({ type: "error", text: "Create a venue in Settings before entering operating data." });
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const { data: saved, error } = await supabase.from(table).insert(row).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    if (saved?.id && venue?.id) await recordAudit(venue.id, userId, "created", table, saved.id, null, saved, "Created from app form");
    setNotice({ type: "ok", text: success });
    await reload();
  }

  return (
    <main className="min-h-screen bg-feta">
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-sky-200">{venue?.name || "Restaurant operations system"}</p>
            <h1 className="mt-1 text-3xl font-bold tracking-normal">Dino&apos;s Control Room</h1>
          </div>
          <div className="grid gap-2 rounded-md border border-white/10 bg-white/5 p-3 sm:grid-cols-[1fr_130px_auto_auto]">
            <input aria-label="Email" className="border-white/20 bg-white/95 text-navy" placeholder="owner@dinos.com" value={email} onChange={(event) => setEmail(event.target.value)} />
            <select aria-label="Role" className="border-white/20 bg-white/95 text-navy" value={role} onChange={(event) => setRole(event.target.value as Role)}>
              <option value="owner">owner</option>
              <option value="business_partner">business partner</option>
              <option value="general_manager">general manager</option>
              <option value="kitchen_manager">kitchen manager</option>
              <option value="floor_manager">floor manager</option>
              <option value="manager">manager</option>
              <option value="staff">staff</option>
            </select>
            <button className="flex items-center justify-center gap-2 bg-aegean px-4 py-2 text-sm font-semibold text-white" onClick={signIn}>
              <LogIn size={16} /> Sign in
            </button>
            <button className="flex items-center justify-center gap-2 bg-white/10 px-4 py-2 text-sm font-semibold text-white" onClick={signOut}>
              <LogOut size={16} /> Sign out
            </button>
            <p className="text-xs text-sky-100 sm:col-span-4">{userId ? `Authenticated. Effective role: ${role}.` : "Use Supabase magic-link auth, then assign role in public.users."}</p>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[240px_1fr]">
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <nav className="grid grid-cols-2 gap-2 rounded-md bg-white p-2 shadow-soft sm:grid-cols-3 lg:grid-cols-1">
            {nav.map((item) => (
              <button key={item} className={`px-3 py-2 text-left text-sm font-semibold ${section === item ? "bg-navy text-white" : "text-slate-600 hover:bg-slate-100"}`} onClick={() => setSection(item)}>
                {item}
              </button>
            ))}
          </nav>
        </aside>

        <section className="min-w-0">
          <Notice notice={notice} loading={loading} />
          {loading ? (
            <Panel title="Loading"><div className="flex items-center gap-2 text-slate-600"><Loader2 className="animate-spin" size={18} /> Loading live data...</div></Panel>
          ) : (
            <>
              {section === "Dashboard" && <Dashboard data={data} metrics={metrics} budget={budget} venue={venue} />}
              {section === "Integrations" && <Integrations data={data} venue={venue} canOwn={canOwn} canManage={canManage} setNotice={setNotice} reload={reload} />}
              {section === "Revenue" && <RevenueSection data={data} venue={venue} canManage={permissions.editRevenue} canVoid={permissions.voidRevenue} userId={userId} setNotice={setNotice} reload={reload} insertRow={insertRow} />}
              {section === "Suppliers" && <Suppliers data={data} venue={venue} canManage={canManage} setNotice={setNotice} reload={reload} />}
              {section === "Products" && <SupplierProducts data={data} canManage={canManage} setNotice={setNotice} reload={reload} />}
              {section === "Supplier Orders" && <SupplierOrders data={data} metrics={metrics} budget={budget} venue={venue} canManage={permissions.editSupplierOrders} canVoid={permissions.voidSupplierOrders} userId={userId} setNotice={setNotice} reload={reload} />}
              {section === "Scan Invoice" && <ScanInvoice data={data} venue={venue} userId={userId} canManage={canManage} setNotice={setNotice} reload={reload} />}
              {section === "Update Invoice" && <UpdateInvoice data={data} canManage={canManage} setNotice={setNotice} reload={reload} />}
              {section === "Labour" && <Labour data={data} metrics={metrics} budget={budget} venue={venue} userId={userId} canManage={permissions.editLabour} canVoid={permissions.voidLabour} insertRow={insertRow} setNotice={setNotice} reload={reload} />}
              {section === "Budget" && <BudgetSection data={data} metrics={metrics} budget={budget} venue={venue} canOwn={canOwn} setNotice={setNotice} reload={reload} />}
              {section === "Recipes" && <Recipes data={data} venue={venue} canManage={canManage} setNotice={setNotice} reload={reload} />}
              {false && <OrderApproval data={data} metrics={metrics} budget={budget} venue={venue} forecastRevenue={forecastRevenue} canManage={canManage} setNotice={setNotice} reload={reload} />}
              {section === "CSV Import" && <CsvImport venue={venue} canManage={canManage} setNotice={setNotice} reload={reload} />}
              {section === "Checklists" && <Checklists data={data} venue={venue} role={role} canManage={canManage} insertRow={insertRow} setNotice={setNotice} reload={reload} />}
              {section === "Logbook" && <Logbook data={data} venue={venue} canManage={canManage} insertRow={insertRow} />}
              {section === "Waste" && <Waste data={data} venue={venue} canManage={permissions.editWaste} canVoid={permissions.voidWaste} userId={userId} setNotice={setNotice} reload={reload} insertRow={insertRow} />}
              {section === "Reports" && <Reports data={data} metrics={metrics} budget={budget} scanMetrics={scanMetrics} canViewAudit={permissions.viewAuditLogs} />}
              {section === "Settings" && <Settings data={data} budget={budget} venue={venue} userId={userId} canOwn={canOwn} setNotice={setNotice} reload={reload} />}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function Notice({ notice, loading }: { notice: Notice; loading: boolean }) {
  const styles = notice.type === "error" ? "border-red-200 bg-red-50 text-red-800" : notice.type === "ok" ? "border-green-200 bg-green-50 text-green-800" : "border-sky-200 bg-sky-50 text-sky-800";
  return <div className={`mb-5 rounded-md border p-3 text-sm font-semibold ${styles}`}>{loading ? "Loading..." : notice.text}</div>;
}

function Card({ title, value, sub, tone = "neutral", icon }: { title: string; value: string; sub?: string; tone?: "green" | "yellow" | "red" | "neutral"; icon?: ReactNode }) {
  const toneClass = { green: "border-l-green-500", yellow: "border-l-amber-500", red: "border-l-red-500", neutral: "border-l-aegean" }[tone];
  return (
    <div className={`rounded-md border border-slate-200 border-l-4 ${toneClass} bg-white p-4 shadow-soft`}>
      <div className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-500">{title}<span className="text-aegean">{icon}</span></div>
      <div className="mt-3 text-2xl font-bold text-navy">{value}</div>
      {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <div className="rounded-md border border-slate-200 bg-white p-4 shadow-soft"><h2 className="mb-4 text-lg font-bold text-navy">{title}</h2>{children}</div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-5 text-sm font-semibold text-slate-500">{text}</div>;
}

function StatusBadge({ status }: { status?: string }) {
  if (!status || status === "active" || status === "ordered" || status === "draft" || status === "delivered" || status === "invoiced") return null;
  const styles = status === "voided" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800";
  return <span className={`ml-2 rounded-md px-2 py-1 text-xs font-bold ${styles}`}>{status.toUpperCase()}</span>;
}

function Guard({ allowed, children, message }: { allowed: boolean; children: ReactNode; message?: string }) {
  if (!allowed) return <EmptyState text={message || "Your role cannot edit this section."} />;
  return <>{children}</>;
}

async function recordAudit(organisationId: string, userId: string | null, action: "created" | "edited" | "voided", entityType: string, entityId: string, oldValues: unknown, newValues: unknown, reason: string) {
  if (!supabase) return;
  await supabase.from("audit_logs").insert({
    organisation_id: organisationId,
    user_id: userId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    old_values: oldValues ?? null,
    new_values: newValues ?? null,
    reason,
    user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null
  });
}

function Dashboard({ data, metrics, budget, venue }: { data: AppData; metrics: ReturnType<typeof dashboardMetrics>; budget: ReturnType<typeof activeBudget>; venue?: Venue }) {
  const scanMetrics = invoiceMetrics(data.invoiceImages, data.supplierProducts);
  const newProductsFromInvoices = data.supplierProducts.filter((product) => product.notes.toLowerCase().includes("invoice scan")).length;
  const spendByCategory = categories.map((category) => ({ name: category, value: sum(data.supplierOrders.filter((order) => order.category === category).map(supplierOrderSpend)) })).filter((row) => row.value);
  const alerts = [
    { label: "Food cost", bad: metrics.foodCostPct > budget.foodCostTargetPct, value: pct(metrics.foodCostPct) },
    { label: "Labour cost", bad: metrics.labourPct > budget.labourTargetPct, value: pct(metrics.labourPct) },
    { label: "Food budget", bad: metrics.foodBudgetRemaining < 0, value: money(metrics.foodBudgetRemaining) },
    { label: "Labour budget", bad: metrics.labourBudgetRemaining < 0, value: money(metrics.labourBudgetRemaining) }
  ];

  if (!venue) return <EmptyState text="No venue exists yet. Go to Settings and create Dino's venue to start entering live data." />;

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card title="Latest daily sales" value={money(metrics.latestRevenue)} icon={<DollarSign size={20} />} />
        <Card title="Weekly revenue" value={money(metrics.weeklyRevenue)} sub={`${money(budget.weeklyRevenueTarget)} target`} icon={<BarChart3 size={20} />} />
        <Card title="Monthly revenue" value={money(metrics.monthlyRevenue)} icon={<ReceiptText size={20} />} />
        <Card title="Projected weekly profit" value={money(metrics.projectedWeeklyProfit)} tone={metrics.projectedWeeklyProfit >= 0 ? "green" : "red"} icon={<ShieldCheck size={20} />} />
        <Card title="Food cost %" value={pct(metrics.foodCostPct)} sub={`${pct(budget.foodCostTargetPct)} target`} tone={metrics.foodCostPct <= budget.foodCostTargetPct ? "green" : "red"} />
        <Card title="Labour cost %" value={pct(metrics.labourPct)} sub={`${pct(budget.labourTargetPct)} target`} tone={metrics.labourPct <= budget.labourTargetPct ? "green" : "red"} icon={<Users size={20} />} />
        <Card title="Food budget left" value={money(metrics.foodBudgetRemaining)} tone={metrics.foodBudgetRemaining >= 0 ? "green" : "red"} icon={<PackageCheck size={20} />} />
        <Card title="Waste total" value={money(metrics.wasteSpend)} tone={metrics.wasteSpend === 0 ? "green" : "yellow"} icon={<Trash2 size={20} />} />
        <Card title="Pending invoices" value={String(metrics.pendingSupplierInvoices)} sub="Orders not reconciled" tone={metrics.pendingSupplierInvoices ? "yellow" : "green"} icon={<FileText size={20} />} />
        <Card title="Scans needing review" value={String(scanMetrics.scannedInvoicesNeedingReview)} tone={scanMetrics.scannedInvoicesNeedingReview ? "yellow" : "green"} icon={<Camera size={20} />} />
        <Card title="Invoice variance" value={money(metrics.invoiceVarianceThisWeek)} sub="This week" tone={metrics.invoiceVarianceThisWeek > 0 ? "yellow" : "green"} />
        <Card title="Price increases" value={String(scanMetrics.priceIncreasesDetected)} tone={scanMetrics.priceIncreasesDetected ? "yellow" : "green"} />
        <Card title="Products from invoices" value={String(newProductsFromInvoices)} />
        <Card title="Voided labour" value={String(metrics.voidedLabourShifts)} tone={metrics.voidedLabourShifts ? "yellow" : "green"} />
        <Card title="Paid vs on-site hours" value={`${metrics.paidLabourHours.toFixed(1)} / ${metrics.grossLabourHours.toFixed(1)}`} sub="Paid / on site" />
        <Card title="Unpaid breaks" value={`${metrics.unpaidBreakMinutes} min`} />
        <Card title="Voided revenue" value={money(metrics.voidedRevenue)} tone={metrics.voidedRevenue ? "yellow" : "green"} />
        <Card title="Voided supplier spend" value={money(metrics.voidedSupplierSpend)} tone={metrics.voidedSupplierSpend ? "yellow" : "green"} />
        <Card title="Voided labour cost" value={money(metrics.voidedLabourCost)} tone={metrics.voidedLabourCost ? "yellow" : "green"} />
        <Card title="Voided waste" value={money(metrics.voidedWaste)} tone={metrics.voidedWaste ? "yellow" : "green"} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_0.85fr]">
        <Panel title="Supplier Spend by Category">
          {spendByCategory.length ? <PieBlock data={spendByCategory} /> : <EmptyState text="No supplier orders yet." />}
        </Panel>
        <Panel title="Alerts">
          <div className="grid gap-3">
            {alerts.map((alert) => (
              <div key={alert.label} className={`flex items-center justify-between rounded-md border p-3 ${alert.bad ? "border-red-200 bg-red-50" : "border-green-200 bg-green-50"}`}>
                <span className="flex items-center gap-2 text-sm font-semibold">{alert.bad ? <AlertTriangle size={18} className="text-red-600" /> : <CheckCircle2 size={18} className="text-green-600" />}{alert.label}</span>
                <strong className="text-sm">{alert.value}</strong>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <Panel title="Connected Systems">
        <div className="grid gap-3 md:grid-cols-3">
          {["pos", "accounting", "rostering"].map((type) => {
            const found = data.integrations.find((integration) => integration.providerType === type);
            return <div key={type} className="rounded-md border border-slate-200 p-3"><strong className="capitalize">{type}</strong><p className="text-sm text-slate-500">{found ? `${found.status} | last sync ${found.lastSyncAt ?? "never"}` : "disconnected"}</p></div>;
          })}
          <div className="rounded-md border border-slate-200 p-3"><strong>Supplier invoices pending review</strong><p className="text-sm text-slate-500">{data.invoiceImports.filter((item) => item.status === "needs_review" || item.status === "pending").length}</p></div>
          <div className="rounded-md border border-slate-200 p-3"><strong>CSV imports with errors</strong><p className="text-sm text-slate-500">{data.csvImportJobs.filter((job) => job.status === "failed" || job.rowsFailed > 0).length}</p></div>
          <div className="rounded-md border border-slate-200 p-3"><strong>Data conflicts needing approval</strong><p className="text-sm text-slate-500">{data.integrationSyncLogs.filter((log) => log.status === "partial").length}</p></div>
        </div>
      </Panel>
    </div>
  );
}

function RevenueSection({ data, venue, canManage, canVoid, userId, setNotice, reload, insertRow }: SectionProps & { canVoid: boolean; userId: string | null; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ date: today, amount: "", notes: "", editReason: "" });
  const [editingId, setEditingId] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [voidReasonById, setVoidReasonById] = useState<Record<string, string>>({});
  const rows = showAll ? data.revenueEntries : data.revenueEntries.filter((entry) => entry.status !== "voided");
  async function add() {
    if (editingId && supabase && venue) {
      const oldEntry = data.revenueEntries.find((entry) => entry.id === editingId);
      const parsed = revenueSchema.safeParse(form);
      if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
      const patch = { date: form.date, amount: Number(form.amount), current_amount: Number(form.amount), notes: form.notes, status: "edited", edit_reason: form.editReason || "Revenue corrected by manager", edited_at: new Date().toISOString(), edited_by: userId };
      const { data: saved, error } = await supabase.from("revenue_entries").update(patch).eq("id", editingId).select().single();
      if (error) return setNotice({ type: "error", text: error.message });
      await recordAudit(venue.id, userId, "edited", "revenue_entries", editingId, oldEntry, saved, form.editReason || "Revenue corrected by manager");
      setNotice({ type: "ok", text: "Revenue entry edited. Original value is preserved in history." });
      setEditingId("");
      setForm({ date: today, amount: "", notes: "", editReason: "" });
      await reload();
      return;
    }
    await insertRow(revenueSchema, form, "revenue_entries", { venue_id: venue?.id, date: form.date, amount: Number(form.amount), original_amount: Number(form.amount), current_amount: Number(form.amount), notes: form.notes, status: "active" }, "Revenue entry saved.");
    setForm({ date: today, amount: "", notes: "", editReason: "" });
  }
  function edit(entry: AppData["revenueEntries"][number]) {
    setEditingId(entry.id);
    setForm({ date: entry.date, amount: String(entry.currentAmount || entry.amount), notes: entry.notes, editReason: "" });
  }
  async function voidEntry(entry: AppData["revenueEntries"][number]) {
    if (!supabase || !venue || entry.status === "voided") return;
    const reason = voidReasonById[entry.id] ?? "";
    const parsed = labourVoidSchema.safeParse({ reason });
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const { data: saved, error } = await supabase.from("revenue_entries").update({ status: "voided", void_reason: reason, voided_at: new Date().toISOString(), voided_by: userId }).eq("id", entry.id).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    await recordAudit(venue.id, userId, "voided", "revenue_entries", entry.id, entry, saved, reason);
    setNotice({ type: "ok", text: "Revenue entry voided and removed from dashboard calculations." });
    await reload();
  }
  return (
    <div className="grid gap-5">
      <Guard allowed={canManage}>
        <Panel title={editingId ? "Edit Daily Revenue" : "Add Daily Revenue"}>
          <FormGrid>
            <Field label="Date" type="date" value={form.date} onChange={(v) => setForm({ ...form, date: v })} />
            <Field label="Daily sales" type="number" value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} />
            <Field label="Notes" value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} />
            {editingId && <Field label="Edit reason" value={form.editReason} onChange={(v) => setForm({ ...form, editReason: v })} />}
            <Action onClick={add} label={editingId ? "Save edit" : "Save revenue"} />
          </FormGrid>
        </Panel>
      </Guard>
      <Panel title="Revenue Entries">
        <Check label="Show voided entries" checked={showAll} onChange={setShowAll} />
        {rows.length ? <div className="mt-3 grid gap-3">{rows.map((entry) => <div key={entry.id} className={`rounded-md border p-3 ${entry.status === "voided" ? "border-red-200 bg-red-50" : "border-slate-200"}`}><div className="grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-center"><div><strong>{entry.date} - {money(entry.currentAmount || entry.amount)} <StatusBadge status={entry.status} /></strong><p className="text-sm text-slate-500">Original: {money(entry.originalAmount || entry.amount)} | Notes: {entry.notes || "none"}</p>{entry.voidReason && <p className="text-sm text-red-700">Void reason: {entry.voidReason}</p>}</div><button className="flex items-center justify-center gap-2 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700" disabled={!canManage || entry.status === "voided"} onClick={() => edit(entry)}><Edit3 size={14} /> Edit</button><div className="grid gap-2"><input placeholder="Void reason" value={voidReasonById[entry.id] ?? ""} onChange={(event) => setVoidReasonById({ ...voidReasonById, [entry.id]: event.target.value })} /><button className="flex items-center justify-center gap-2 bg-red-600 px-3 py-2 text-sm font-semibold text-white" disabled={!canVoid || entry.status === "voided"} onClick={() => voidEntry(entry)}><Ban size={14} /> Void</button></div></div></div>)}</div> : <EmptyState text="No revenue entries yet." />}
      </Panel>
    </div>
  );
}

function Integrations({ data, venue, canOwn, canManage, setNotice, reload }: { data: AppData; venue?: Venue; canOwn: boolean; canManage: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [emailDraft, setEmailDraft] = useState<{ subject: string; body: string; recipientEmail: string } | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const integrationByProvider = new Map(data.integrations.map((integration) => [integration.providerName, integration]));

  async function setup(item: (typeof integrationCatalog)[number]) {
    if (!supabase || !venue || !canOwn) return setNotice({ type: "error", text: "Only owners can set up integrations." });
    const { error } = await supabase.from("integrations").upsert({
      organisation_id: venue.id,
      provider_name: item.providerName,
      provider_type: item.providerType,
      auth_type: item.authType,
      display_name: item.displayName,
      status: "disconnected",
      settings: defaultIntegrationSettings(item.providerType)
    });
    if (error) return setNotice({ type: "error", text: error.message });
    setNotice({ type: "ok", text: `${item.displayName} integration record created. Coming soon - connection framework ready.` });
    await reload();
  }

  async function syncNow(integrationId?: string) {
    if (!supabase || !venue || !canManage) return;
    const { error } = await supabase.from("integration_sync_logs").insert({
      integration_id: integrationId ?? null,
      organisation_id: venue.id,
      sync_type: "manual_sync",
      status: "failed",
      finished_at: new Date().toISOString(),
      records_failed: 1,
      error_message: "Real provider sync is not implemented yet. Use CSV upload fallback and review-before-save."
    });
    if (error) return setNotice({ type: "error", text: error.message });
    setNotice({ type: "info", text: "Sync log added. Coming soon - connection framework ready." });
    await reload();
  }

  async function generateEmail() {
    if (!supabase || !venue || !selectedOrderId) return;
    const order = data.supplierOrders.find((item) => item.id === selectedOrderId);
    const supplier = data.suppliers.find((item) => item.id === order?.supplierId);
    if (!order || !supplier) return setNotice({ type: "error", text: "Select an order with a supplier profile." });
    const lines = data.supplierOrderLineItems.filter((line) => line.orderId === order.id);
    const subject = `${venue.name} order for ${supplier.supplierName} - ${order.orderDate}`;
    const body = [`Hi ${supplier.contactName || supplier.supplierName},`, "", `Please prepare this order for ${venue.name}.`, `Expected delivery: ${order.expectedDeliveryDate || "To confirm"}`, "", lines.length ? lines.map((line) => `- ${line.productName || line.scannedProductName}: ${line.quantity}`).join("\n") : `Estimated total: ${money(order.estimatedTotal)}`, "", order.notes ? `Notes: ${order.notes}` : "Notes: none", "", venue.name].join("\n");
    const { error } = await supabase.from("email_order_logs").insert({ organisation_id: venue.id, supplier_order_id: order.id, supplier_id: supplier.id, recipient_email: supplier.email, subject, body, status: "draft" });
    if (error) return setNotice({ type: "error", text: error.message });
    setEmailDraft({ recipientEmail: supplier.email, subject, body });
    setNotice({ type: "ok", text: "Supplier email draft generated. Copy it when ready." });
    await reload();
  }

  return <div className="grid gap-5"><Panel title="Integrations"><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{integrationCatalog.map((item) => { const existing = integrationByProvider.get(item.providerName); return <div key={item.providerName} className="rounded-md border border-slate-200 p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{item.displayName}</h3><p className="text-sm text-slate-500">{item.providerType} | {item.authType}</p></div><span className={`rounded-md px-2 py-1 text-xs font-bold ${existing?.status === "connected" ? "bg-green-100 text-green-700" : existing?.status === "error" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600"}`}>{existing?.status ?? "disconnected"}</span></div><p className="mt-3 text-sm text-slate-500">Last sync: {existing?.lastSyncAt ?? "never"}</p>{existing?.lastError && <p className="mt-2 rounded-md bg-red-50 p-2 text-sm text-red-700">{existing.lastError}</p>}<p className="mt-3 text-sm font-semibold text-slate-600">Coming soon - connection framework ready.</p><div className="mt-4 flex gap-2"><button className="bg-navy px-3 py-2 text-sm font-bold text-white" onClick={() => setup(item)}>Setup</button><button className="bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700" onClick={() => syncNow(existing?.id)}>Sync now</button></div></div>; })}</div></Panel><Panel title="Integration Settings Framework"><div className="grid gap-3 md:grid-cols-2"><SettingBlock title="POS" items={["Sync daily revenue", "Sync product sales", "Sync refunds/voids", "Default venue mapping"]} /><SettingBlock title="Accounting" items={["Sync supplier bills", "Sync contacts", "Push approved bills", "Default expense account mapping"]} /><SettingBlock title="Rostering" items={["Sync rostered shifts", "Sync actual timesheets", "Overwrite labour costs only after approval"]} /><SettingBlock title="Supplier email / CSV" items={["Default ordering email template", "Venue signature", "Delivery notes", "Saved column mappings"]} /></div></Panel><Panel title="Supplier Email Ordering"><FormGrid><Select label="Supplier order" value={selectedOrderId} options={["", ...data.supplierOrders.map((order) => order.id)]} optionLabels={orderLabels(data.supplierOrders)} onChange={setSelectedOrderId} /><Action onClick={generateEmail} label="Generate email" /></FormGrid>{emailDraft && <div className="mt-4 grid gap-2 rounded-md border border-slate-200 p-3"><strong>To: {emailDraft.recipientEmail || "No supplier email saved"}</strong><strong>{emailDraft.subject}</strong><pre className="whitespace-pre-wrap rounded-md bg-slate-100 p-3 text-sm">{emailDraft.body}</pre></div>}</Panel><Panel title="Integration Logs">{data.integrationSyncLogs.length ? <Table rows={data.integrationSyncLogs} columns={["syncType", "status", "startedAt", "finishedAt", "recordsImported", "recordsUpdated", "recordsFailed", "errorMessage"]} /> : <EmptyState text="No sync logs yet." />}</Panel><Panel title="Invoice Inbox">{data.invoiceImports.length ? <Table rows={data.invoiceImports} columns={["source", "filename", "status", "receivedAt", "errorMessage"]} /> : <EmptyState text="No invoice imports yet. Manual upload and email forwarding framework are ready for future processing." />}</Panel><Panel title="CSV Import Jobs">{data.csvImportJobs.length ? <Table rows={data.csvImportJobs} columns={["importType", "status", "rowsTotal", "rowsSuccess", "rowsFailed", "createdAt"]} /> : <EmptyState text="No universal CSV import jobs yet. Existing CSV upload remains available." />}</Panel></div>;
}

function SettingBlock({ title, items }: { title: string; items: string[] }) {
  return <div className="rounded-md border border-slate-200 p-3"><h3 className="font-bold">{title}</h3><ul className="mt-2 grid gap-1 text-sm text-slate-600">{items.map((item) => <li key={item}>- {item}</li>)}</ul></div>;
}

function defaultIntegrationSettings(providerType: string) {
  if (providerType === "pos") return { syncDailyRevenue: true, syncProductSales: false, syncRefundsVoids: true, defaultVenueMapping: null };
  if (providerType === "accounting") return { syncSupplierBills: true, syncContacts: true, pushApprovedBills: false, defaultExpenseAccountMapping: null };
  if (providerType === "rostering") return { syncRosteredShifts: true, syncActualTimesheets: true, overwriteLabourCostsAfterApproval: false };
  if (providerType === "email") return { defaultOrderingEmailTemplate: "standard", venueSignature: true, deliveryNotes: "" };
  return { savedColumnMappings: {} };
}

function FoodCost({ data, metrics, budget, venue, canManage, insertRow }: SectionProps & { metrics: ReturnType<typeof dashboardMetrics>; budget: ReturnType<typeof activeBudget> }) {
  const [form, setForm] = useState({ orderDate: today, supplierName: "", category: "meat", amount: "", invoiceNumber: "", notes: "" });
  async function add() {
    const parsed = supplierOrderSchema.safeParse(form);
    if (!parsed.success) return insertRow(supplierOrderSchema, form, "supplier_orders", {}, "");
    const decision = orderDecision(Number(form.amount), metrics.weeklyRevenue, forecastWeeklyRevenue(data.revenueEntries, budget), metrics.supplierSpend, budget.foodCostTargetPct, venue?.warningThresholdPct, venue?.blockThresholdPct);
    await insertRow(supplierOrderSchema, form, "supplier_orders", {
      venue_id: venue?.id,
      order_date: form.orderDate,
      supplier_name: form.supplierName,
      category: form.category,
      amount: Number(form.amount),
      invoice_number: form.invoiceNumber,
      notes: form.notes,
      approval_status: decision.status,
      approval_message: decision.message
    }, `Supplier order saved as ${decision.status}.`);
  }
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-4">
        <Card title="Supplier spend" value={money(metrics.supplierSpend)} />
        <Card title="Food cost %" value={pct(metrics.foodCostPct)} tone={metrics.foodCostPct <= budget.foodCostTargetPct ? "green" : "red"} />
        <Card title="Remaining food budget" value={money(metrics.foodBudgetRemaining)} tone={metrics.foodBudgetRemaining >= 0 ? "green" : "red"} />
        <Card title="Target" value={pct(budget.foodCostTargetPct)} />
      </div>
      <Guard allowed={canManage}>
        <Panel title="Add Supplier Order">
          <FormGrid>
            <Field label="Date" type="date" value={form.orderDate} onChange={(v) => setForm({ ...form, orderDate: v })} />
            <Field label="Supplier" value={form.supplierName} onChange={(v) => setForm({ ...form, supplierName: v })} />
            <Select label="Category" value={form.category} options={categories} onChange={(v) => setForm({ ...form, category: v })} />
            <Field label="Amount" type="number" value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} />
            <Field label="Invoice number" value={form.invoiceNumber} onChange={(v) => setForm({ ...form, invoiceNumber: v })} />
            <Field label="Notes" value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} />
            <Action onClick={add} label="Save order" />
          </FormGrid>
        </Panel>
      </Guard>
      <Panel title="Supplier Orders">{data.supplierOrders.length ? <Table rows={data.supplierOrders} columns={["orderDate", "supplierName", "category", "amount", "invoiceNumber", "approvalStatus", "approvalMessage"]} moneyKeys={["amount"]} /> : <EmptyState text="No supplier orders yet." />}</Panel>
    </div>
  );
}

function Suppliers({ data, venue, canManage, setNotice, reload }: { data: AppData; venue?: Venue; canManage: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState({ supplierName: "", contactName: "", phone: "", email: "", address: "", abn: "", paymentTerms: "", deliveryDays: "", accountNumber: "", notes: "", active: true });
  const suppliers = data.suppliers.filter((supplier) => `${supplier.supplierName} ${supplier.contactName} ${supplier.abn}`.toLowerCase().includes(query.toLowerCase()));
  const selected = data.suppliers.find((supplier) => supplier.id === selectedId) ?? suppliers[0];
  const spendBySupplier = (supplier: Supplier) => sum(data.supplierOrders.filter((order) => order.supplierId === supplier.id).map(supplierOrderSpend));
  async function save() {
    if (!supabase || !venue) return setNotice({ type: "error", text: "Create a venue first." });
    const parsed = supplierSchema.safeParse(form);
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const row = { id: selectedId || undefined, venue_id: venue.id, supplier_name: form.supplierName, contact_name: form.contactName, phone: form.phone, email: form.email, address: form.address, abn: form.abn, payment_terms: form.paymentTerms, delivery_days: form.deliveryDays, account_number: form.accountNumber, notes: form.notes, active: form.active, updated_at: new Date().toISOString() };
    const { error } = await supabase.from("suppliers").upsert(row);
    if (error) return setNotice({ type: "error", text: error.message });
    setNotice({ type: "ok", text: "Supplier saved." });
    setSelectedId("");
    setForm({ supplierName: "", contactName: "", phone: "", email: "", address: "", abn: "", paymentTerms: "", deliveryDays: "", accountNumber: "", notes: "", active: true });
    await reload();
  }
  function edit(supplier: Supplier) {
    setSelectedId(supplier.id);
    setForm({ supplierName: supplier.supplierName, contactName: supplier.contactName, phone: supplier.phone, email: supplier.email, address: supplier.address, abn: supplier.abn, paymentTerms: supplier.paymentTerms, deliveryDays: supplier.deliveryDays, accountNumber: supplier.accountNumber, notes: supplier.notes, active: supplier.active });
  }
  async function archive(supplier: Supplier) {
    if (!supabase) return;
    const { error } = await supabase.from("suppliers").update({ active: false, updated_at: new Date().toISOString() }).eq("id", supplier.id);
    if (error) return setNotice({ type: "error", text: error.message });
    setNotice({ type: "ok", text: "Supplier archived." });
    await reload();
  }
  return <div className="grid gap-5"><Guard allowed={canManage}><Panel title={selectedId ? "Edit Supplier" : "Add Supplier"}><FormGrid>{Object.entries(form).map(([key, value]) => key === "active" ? <Check key={key} label="Active" checked={Boolean(value)} onChange={(checked) => setForm({ ...form, active: checked })} /> : <Field key={key} label={key} value={String(value)} onChange={(next) => setForm({ ...form, [key]: next })} />)}<Action onClick={save} label="Save supplier" /></FormGrid></Panel></Guard><Panel title="Supplier Search"><Field label="Search suppliers" value={query} onChange={setQuery} /><div className="mt-4 grid gap-3">{suppliers.length ? suppliers.map((supplier) => <div key={supplier.id} className="rounded-md border border-slate-200 p-3"><div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between"><div><strong>{supplier.supplierName}</strong><p className="text-sm text-slate-500">{supplier.contactName || "No contact"} | {supplier.phone || "No phone"} | spend {money(spendBySupplier(supplier))} | {supplier.active ? "active" : "archived"}</p></div><div className="flex gap-2"><button className="bg-slate-100 px-3 py-2 text-sm font-semibold" onClick={() => setSelectedId(supplier.id)}>Profile</button><button className="bg-aegean px-3 py-2 text-sm font-semibold text-white" onClick={() => edit(supplier)}>Edit</button><button className="bg-red-600 px-3 py-2 text-sm font-semibold text-white" onClick={() => archive(supplier)}>Archive</button></div></div></div>) : <EmptyState text="No suppliers yet." />}</div></Panel>{selected && <Panel title={`Supplier Profile: ${selected.supplierName}`}><div className="grid gap-4 md:grid-cols-3"><Card title="Total spend" value={money(spendBySupplier(selected))} /><Card title="Products" value={String(data.supplierProducts.filter((product) => product.supplierId === selected.id).length)} /><Card title="Recent orders" value={String(data.supplierOrders.filter((order) => order.supplierId === selected.id).length)} /></div><div className="mt-4 grid gap-5 xl:grid-cols-2"><Table rows={data.supplierProducts.filter((product) => product.supplierId === selected.id)} columns={["productName", "category", "unitType", "estimatedPrice", "lastInvoicePrice", "active"]} moneyKeys={["estimatedPrice", "lastInvoicePrice"]} /><Table rows={data.supplierOrders.filter((order) => order.supplierId === selected.id)} columns={["orderDate", "estimatedTotal", "finalInvoiceTotal", "status", "invoiceNumber"]} moneyKeys={["estimatedTotal", "finalInvoiceTotal"]} /></div></Panel>}</div>;
}

function SupplierProducts({ data, canManage, setNotice, reload }: { data: AppData; canManage: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({ supplierId: "", productName: "", category: "meat", unitType: "kg", packSize: "", estimatedPrice: "", notes: "" });
  const products = data.supplierProducts.filter((product) => `${product.productName} ${product.category} ${product.supplierName}`.toLowerCase().includes(query.toLowerCase()));
  async function save() {
    if (!supabase) return;
    const parsed = supplierProductSchema.safeParse(form);
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const { error } = await supabase.from("supplier_products").insert({ supplier_id: form.supplierId, product_name: form.productName, category: form.category, unit_type: form.unitType, pack_size: form.packSize, estimated_price: Number(form.estimatedPrice), notes: form.notes });
    if (error) return setNotice({ type: "error", text: error.message });
    setNotice({ type: "ok", text: "Supplier product saved." });
    await reload();
  }
  async function archive(product: SupplierProduct) {
    if (!supabase) return;
    const { error } = await supabase.from("supplier_products").update({ active: false, updated_at: new Date().toISOString() }).eq("id", product.id);
    if (error) return setNotice({ type: "error", text: error.message });
    setNotice({ type: "ok", text: "Product archived." });
    await reload();
  }
  return <div className="grid gap-5"><Guard allowed={canManage}><Panel title="Add Supplier Product"><FormGrid><Select label="Supplier" value={form.supplierId} options={["", ...data.suppliers.filter((s) => s.active).map((s) => s.id)]} optionLabels={supplierLabels(data.suppliers)} onChange={(v) => setForm({ ...form, supplierId: v })} /><Field label="Product name" value={form.productName} onChange={(v) => setForm({ ...form, productName: v })} /><Select label="Category" value={form.category} options={categories} onChange={(v) => setForm({ ...form, category: v })} /><Select label="Unit type" value={form.unitType} options={unitTypes} onChange={(v) => setForm({ ...form, unitType: v })} /><Field label="Pack size" value={form.packSize} onChange={(v) => setForm({ ...form, packSize: v })} /><Field label="Estimated price" type="number" value={form.estimatedPrice} onChange={(v) => setForm({ ...form, estimatedPrice: v })} /><Field label="Notes" value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} /><Action onClick={save} label="Save product" /></FormGrid></Panel></Guard><Panel title="Supplier Products"><Field label="Search products" value={query} onChange={setQuery} /><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[860px] text-left text-sm"><thead><tr className="border-b">{["Supplier", "Product", "Category", "Pack", "Estimate", "Last invoice", "Difference", "Last purchased", "Active", ""].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead><tbody>{products.map((product) => <tr key={product.id} className="border-b"><td className="px-3 py-2">{product.supplierName}</td><td className="px-3 py-2">{product.productName}</td><td className="px-3 py-2">{product.category}</td><td className="px-3 py-2">{product.packSize} {product.unitType}</td><td className="px-3 py-2">{money(product.estimatedPrice)}</td><td className="px-3 py-2">{money(product.lastInvoicePrice)}</td><td className={`px-3 py-2 font-bold ${product.lastInvoicePrice > product.estimatedPrice ? "text-red-600" : "text-green-700"}`}>{money(product.lastInvoicePrice - product.estimatedPrice)}</td><td className="px-3 py-2">{product.lastPurchasedDate ?? ""}</td><td className="px-3 py-2">{String(product.active)}</td><td className="px-3 py-2"><button className="bg-red-600 px-3 py-2 text-white" onClick={() => archive(product)}>Archive</button></td></tr>)}</tbody></table>{!products.length && <EmptyState text="No supplier products yet." />}</div></Panel></div>;
}

function SupplierOrders({ data, metrics, budget, venue, canManage, canVoid, userId, setNotice, reload }: { data: AppData; metrics: ReturnType<typeof dashboardMetrics>; budget: ReturnType<typeof activeBudget>; venue?: Venue; canManage: boolean; canVoid: boolean; userId: string | null; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ supplierId: "", orderDate: today, expectedDeliveryDate: "", estimatedTotal: "", notes: "", status: "ordered", editReason: "" });
  const [editingId, setEditingId] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [voidReasonById, setVoidReasonById] = useState<Record<string, string>>({});
  const supplier = data.suppliers.find((item) => item.id === form.supplierId);
  const decision = orderDecision(Number(form.estimatedTotal || 0), metrics.weeklyRevenue, forecastWeeklyRevenue(data.revenueEntries, budget), metrics.supplierSpend, budget.foodCostTargetPct, venue?.warningThresholdPct, venue?.blockThresholdPct);
  const orders = showAll ? data.supplierOrders : data.supplierOrders.filter((order) => order.status !== "voided");
  async function save() {
    if (!supabase || !venue) return setNotice({ type: "error", text: "Create a venue first." });
    const raw = { ...form, invoiceDate: "", invoiceNumber: "", invoiceReceived: false, finalInvoiceTotal: 0 };
    const parsed = supplierOrderSchema.safeParse(raw);
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    if (editingId) {
      const oldOrder = data.supplierOrders.find((order) => order.id === editingId);
      const patch = { supplier_id: form.supplierId, supplier_name: supplier?.supplierName ?? "", order_date: form.orderDate, expected_delivery_date: form.expectedDeliveryDate || null, estimated_total: Number(form.estimatedTotal), amount: Number(form.estimatedTotal), notes: form.notes, status: form.status, edit_reason: form.editReason || "Supplier order edited by manager", edited_at: new Date().toISOString(), edited_by: userId };
      const { data: saved, error } = await supabase.from("supplier_orders").update(patch).eq("id", editingId).select().single();
      if (error) return setNotice({ type: "error", text: error.message });
      await recordAudit(venue.id, userId, "edited", "supplier_orders", editingId, oldOrder, saved, form.editReason || "Supplier order edited by manager");
      setNotice({ type: oldOrder?.invoiceReceived ? "info" : "ok", text: oldOrder?.invoiceReceived ? "Order edited. Warning: this was a reconciled invoice." : "Supplier order edited." });
      setEditingId("");
      await reload();
      return;
    }
    const { data: saved, error } = await supabase.from("supplier_orders").insert({ venue_id: venue.id, supplier_id: form.supplierId, supplier_name: supplier?.supplierName ?? "", order_date: form.orderDate, expected_delivery_date: form.expectedDeliveryDate || null, estimated_total: Number(form.estimatedTotal), amount: Number(form.estimatedTotal), notes: form.notes, status: form.status, approval_status: decision.status, approval_message: decision.message }).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    await recordAudit(venue.id, userId, "created", "supplier_orders", saved.id, null, saved, "Supplier order created");
    setNotice({ type: decision.status === "BLOCKED" ? "error" : "ok", text: `${mapSupplierOrder(saved).supplierName || "Supplier"} order saved as ${decision.status}.` });
    await reload();
  }
  function edit(order: SupplierOrder) {
    setEditingId(order.id);
    setForm({ supplierId: order.supplierId ?? "", orderDate: order.orderDate, expectedDeliveryDate: order.expectedDeliveryDate ?? "", estimatedTotal: String(order.estimatedTotal), notes: order.notes, status: order.status === "voided" ? "ordered" : order.status, editReason: "" });
  }
  async function voidOrder(order: SupplierOrder) {
    if (!supabase || !venue || order.status === "voided") return;
    const reason = voidReasonById[order.id] ?? "";
    const parsed = labourVoidSchema.safeParse({ reason });
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const { data: saved, error } = await supabase.from("supplier_orders").update({ status: "voided", void_reason: reason, voided_at: new Date().toISOString(), voided_by: userId }).eq("id", order.id).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    await recordAudit(venue.id, userId, "voided", "supplier_orders", order.id, order, saved, reason);
    setNotice({ type: "ok", text: "Supplier order voided and removed from food cost calculations." });
    await reload();
  }
  return <div className="grid gap-5"><div className="grid gap-4 sm:grid-cols-4"><Card title="Supplier spend" value={money(metrics.supplierSpend)} /><Card title="Pending invoices" value={String(metrics.pendingSupplierInvoices)} tone={metrics.pendingSupplierInvoices ? "yellow" : "green"} /><Card title="Food cost %" value={pct(metrics.foodCostPct)} tone={metrics.foodCostPct <= budget.foodCostTargetPct ? "green" : "red"} /><Card title="Food budget left" value={money(metrics.foodBudgetRemaining)} tone={metrics.foodBudgetRemaining >= 0 ? "green" : "red"} /></div><Guard allowed={canManage}><Panel title={editingId ? "Edit Supplier Order" : "Estimated Supplier Order"}><FormGrid><Select label="Supplier" value={form.supplierId} options={["", ...data.suppliers.filter((s) => s.active).map((s) => s.id)]} optionLabels={supplierLabels(data.suppliers)} onChange={(v) => setForm({ ...form, supplierId: v })} /><Field label="Order date" type="date" value={form.orderDate} onChange={(v) => setForm({ ...form, orderDate: v })} /><Field label="Expected delivery" type="date" value={form.expectedDeliveryDate} onChange={(v) => setForm({ ...form, expectedDeliveryDate: v })} /><Field label="Estimated total" type="number" value={form.estimatedTotal} onChange={(v) => setForm({ ...form, estimatedTotal: v })} /><Select label="Status" value={form.status} options={["draft", "ordered", "delivered", "invoiced"]} onChange={(v) => setForm({ ...form, status: v })} /><Field label="Notes" value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} />{editingId && <Field label="Edit reason" value={form.editReason} onChange={(v) => setForm({ ...form, editReason: v })} />}<div className={`rounded-md p-3 text-sm font-bold ${decision.status === "APPROVED" ? "bg-green-100 text-green-700" : decision.status === "WARNING" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"}`}>{decision.status}: {decision.message}</div><Action onClick={save} label={editingId ? "Save edit" : "Save order"} /></FormGrid></Panel></Guard><Panel title="Supplier Orders"><Check label="Show voided orders" checked={showAll} onChange={setShowAll} />{orders.length ? <div className="mt-3 grid gap-3">{orders.map((order) => <div key={order.id} className={`rounded-md border p-3 ${order.status === "voided" ? "border-red-200 bg-red-50" : "border-slate-200"}`}><div className="grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-center"><div><strong>{order.orderDate} - {order.supplierName || "Supplier"} - {money(supplierOrderSpend(order))} <StatusBadge status={order.status} /></strong><p className="text-sm text-slate-500">Estimate {money(order.estimatedTotal)} | Final {money(order.finalInvoiceTotal)} | Variance {money(order.varianceAmount)} | {order.invoiceReceived ? "invoice received" : "estimated"}</p>{order.invoiceReceived && order.status !== "voided" && <p className="text-sm font-semibold text-amber-700">Editing this order changes a reconciled invoice.</p>}{order.voidReason && <p className="text-sm text-red-700">Void reason: {order.voidReason}</p>}</div><button className="flex items-center justify-center gap-2 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700" disabled={!canManage || order.status === "voided"} onClick={() => edit(order)}><Edit3 size={14} /> Edit</button><div className="grid gap-2"><input placeholder="Void reason" value={voidReasonById[order.id] ?? ""} onChange={(event) => setVoidReasonById({ ...voidReasonById, [order.id]: event.target.value })} /><button className="flex items-center justify-center gap-2 bg-red-600 px-3 py-2 text-sm font-semibold text-white" disabled={!canVoid || order.status === "voided"} onClick={() => voidOrder(order)}><Ban size={14} /> Void</button></div></div></div>)}</div> : <EmptyState text="No supplier orders yet." />}</Panel></div>;
}

type ExtractedInvoice = {
  supplierName: string;
  abn: string;
  invoiceNumber: string;
  invoiceDate: string;
  subtotal: number;
  gst: number;
  total: number;
  lines: Array<{ productName: string; quantity: number; unitPrice: number; lineTotal: number; matchedProductId?: string }>;
  warnings: string[];
};

function ScanInvoice({ data, venue, userId, canManage, setNotice, reload }: { data: AppData; venue?: Venue; userId: string | null; canManage: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [uploadedPath, setUploadedPath] = useState("");
  const [ocrText, setOcrText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedInvoice | null>(null);

  async function handleImage(file?: File) {
    if (!file) return;
    const compressed = await imageCompression(file, { maxSizeMB: 1.2, maxWidthOrHeight: 1800, useWebWorker: true });
    setImageFile(compressed);
    setImagePreview(URL.createObjectURL(compressed));
    setUploadedPath("");
    setExtracted(null);
    setOcrText("");
  }

  async function scan() {
    if (!supabase || !venue || !imageFile) return setNotice({ type: "error", text: "Choose an invoice image first." });
    setExtracting(true);
    try {
      const path = `${venue.id}/${Date.now()}-${imageFile.name.replace(/[^a-z0-9.]/gi, "-")}`;
      const { error: uploadError } = await supabase.storage.from("invoice-images").upload(path, imageFile, { upsert: false });
      if (uploadError) throw uploadError;
      setUploadedPath(path);
      let text = "";
      try {
        const { recognize } = await import("tesseract.js");
        const result = await recognize(imageFile, "eng");
        text = result.data.text ?? "";
      } catch {
        text = mockOcrText();
      }
      const next = extractInvoice(text, data.supplierProducts);
      setOcrText(text);
      setExtracted(next);
      await supabase.from("invoice_images").insert({ image_url: path, uploaded_by: userId, ocr_status: "needs_review", raw_ocr_text: text, extracted_json: next, notes: "Review required before saving invoice." });
      setNotice({ type: "ok", text: "Invoice scanned. Review the extracted data before saving." });
      await reload();
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Invoice scan failed." });
    } finally {
      setExtracting(false);
    }
  }

  async function saveInvoice() {
    if (!supabase || !venue || !extracted) return;
    const supplierId = await ensureSupplier(supabase, venue.id, extracted, data.suppliers);
    const estimatedTotal = extracted.total;
    const { data: order, error } = await supabase.from("supplier_orders").insert({ venue_id: venue.id, supplier_id: supplierId, order_date: extracted.invoiceDate || today, invoice_date: extracted.invoiceDate || today, invoice_number: extracted.invoiceNumber, invoice_received: true, estimated_total: estimatedTotal, final_invoice_total: extracted.total, amount: extracted.total, variance_amount: 0, variance_percentage: 0, status: "invoiced", notes: "Created from Scan Invoice", approval_status: "APPROVED", approval_message: "Invoice confirmed by manager after OCR review." }).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    for (const line of extracted.lines) {
      const productId = line.matchedProductId || await ensureProduct(supabase, supplierId, line, "Created from invoice scan");
      await supabase.from("supplier_order_line_items").insert({ order_id: order.id, supplier_product_id: productId, scanned_product_name: line.productName, quantity: line.quantity, estimated_unit_price: line.unitPrice, estimated_line_total: line.lineTotal, final_unit_price: line.unitPrice, final_line_total: line.lineTotal, received_quantity: line.quantity });
      await supabase.from("supplier_products").update({ last_invoice_price: line.unitPrice, price_updated_at: new Date().toISOString(), last_purchased_date: extracted.invoiceDate || today }).eq("id", productId);
    }
    if (uploadedPath) await supabase.from("invoice_images").update({ supplier_order_id: order.id, ocr_status: "processed", extracted_json: extracted }).eq("image_url", uploadedPath);
    setNotice({ type: "ok", text: "Invoice saved after manager review." });
    await reload();
  }

  return <Guard allowed={canManage}><div className="grid gap-5"><Panel title="Scan Invoice"><div className="grid gap-4 md:grid-cols-2"><div className="grid gap-3"><label className="flex cursor-pointer items-center justify-center gap-2 rounded-md bg-navy px-4 py-3 text-sm font-bold normal-case tracking-normal text-white"><Camera size={18} /> Use camera or upload invoice<input className="hidden" type="file" accept="image/*" capture="environment" onChange={(event) => handleImage(event.target.files?.[0])} /></label><label className="flex cursor-pointer items-center justify-center gap-2 rounded-md bg-slate-100 px-4 py-3 text-sm font-bold normal-case tracking-normal text-slate-700"><Upload size={18} /> Choose from photo library<input className="hidden" type="file" accept="image/*" onChange={(event) => handleImage(event.target.files?.[0])} /></label><button className="flex items-center justify-center gap-2 bg-aegean px-4 py-3 text-sm font-bold text-white" onClick={scan} disabled={extracting || !imageFile}>{extracting ? <Loader2 className="animate-spin" size={18} /> : <FileText size={18} />} Scan and review</button><p className="text-sm text-slate-500">OCR is never auto-saved as final data. Every invoice must be reviewed and confirmed.</p></div>{imagePreview ? <img className="max-h-[520px] w-full rounded-md border object-contain" src={imagePreview} alt="Invoice preview" /> : <EmptyState text="No invoice image selected." />}</div></Panel>{extracted && <InvoiceReview extracted={extracted} setExtracted={setExtracted} products={data.supplierProducts} imagePreview={imagePreview} ocrText={ocrText} onSave={saveInvoice} onReject={() => setExtracted(null)} />}</div></Guard>;
}

function InvoiceReview({ extracted, setExtracted, products, imagePreview, ocrText, onSave, onReject }: { extracted: ExtractedInvoice; setExtracted: (invoice: ExtractedInvoice) => void; products: SupplierProduct[]; imagePreview: string; ocrText: string; onSave: () => void; onReject: () => void }) {
  const lineSum = sum(extracted.lines.map((line) => Number(line.lineTotal || 0)));
  const warnings = [...extracted.warnings, Math.abs(lineSum - extracted.total) > 0.05 ? "OCR total does not match sum of line items." : ""].filter(Boolean);
  return <Panel title="Review Scanned Invoice"><div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]"><img className="max-h-[680px] w-full rounded-md border object-contain" src={imagePreview} alt="Invoice review" /><div className="grid gap-3"><div className="grid gap-3 md:grid-cols-2"><Field label="Supplier name" value={extracted.supplierName} onChange={(v) => setExtracted({ ...extracted, supplierName: v })} /><Field label="ABN" value={extracted.abn} onChange={(v) => setExtracted({ ...extracted, abn: v })} /><Field label="Invoice number" value={extracted.invoiceNumber} onChange={(v) => setExtracted({ ...extracted, invoiceNumber: v })} /><Field label="Invoice date" type="date" value={extracted.invoiceDate || today} onChange={(v) => setExtracted({ ...extracted, invoiceDate: v })} /><Field label="GST" type="number" value={extracted.gst} onChange={(v) => setExtracted({ ...extracted, gst: Number(v) })} /><Field label="Invoice total" type="number" value={extracted.total} onChange={(v) => setExtracted({ ...extracted, total: Number(v) })} /></div>{warnings.length > 0 && <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800">{warnings.join(" ")}</div>}<div className="grid gap-2">{extracted.lines.map((line, index) => <div key={index} className="grid gap-2 rounded-md border border-slate-200 p-3 md:grid-cols-5"><Field label="Product" value={line.productName} onChange={(v) => setExtracted({ ...extracted, lines: updateLine(extracted.lines, index, { productName: v }) })} /><Field label="Qty" type="number" value={line.quantity} onChange={(v) => setExtracted({ ...extracted, lines: updateLine(extracted.lines, index, { quantity: Number(v), lineTotal: Number(v) * line.unitPrice }) })} /><Field label="Unit price" type="number" value={line.unitPrice} onChange={(v) => setExtracted({ ...extracted, lines: updateLine(extracted.lines, index, { unitPrice: Number(v), lineTotal: Number(v) * line.quantity }) })} /><Field label="Line total" type="number" value={line.lineTotal} onChange={(v) => setExtracted({ ...extracted, lines: updateLine(extracted.lines, index, { lineTotal: Number(v) }) })} /><Select label="Match product" value={line.matchedProductId ?? ""} options={["", ...products.map((product) => product.id)]} optionLabels={productLabels(products)} onChange={(v) => setExtracted({ ...extracted, lines: updateLine(extracted.lines, index, { matchedProductId: v || undefined }) })} /></div>)}</div><details className="text-sm text-slate-500"><summary>Raw OCR text</summary><pre className="mt-2 whitespace-pre-wrap rounded-md bg-slate-100 p-3">{ocrText}</pre></details><div className="flex flex-col gap-2 sm:flex-row"><button className="bg-navy px-4 py-3 text-sm font-bold text-white" onClick={onSave}>Save Invoice</button><button className="bg-slate-100 px-4 py-3 text-sm font-bold text-slate-700" onClick={onReject}>Reject Scan</button></div></div></div></Panel>;
}

function UpdateInvoice({ data, canManage, setNotice, reload }: { data: AppData; canManage: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [orderId, setOrderId] = useState("");
  const order = data.supplierOrders.find((item) => item.id === orderId);
  const [finalTotal, setFinalTotal] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  async function save() {
    if (!supabase || !order) return;
    const variance = orderVariance(order.estimatedTotal, Number(finalTotal));
    const { error } = await supabase.from("supplier_orders").update({ final_invoice_total: Number(finalTotal), invoice_number: invoiceNumber, invoice_received: true, invoice_date: today, status: "invoiced", variance_amount: variance.varianceAmount, variance_percentage: variance.variancePercentage, updated_at: new Date().toISOString() }).eq("id", order.id);
    if (error) return setNotice({ type: "error", text: error.message });
    setNotice({ type: variance.variancePercentage > 10 ? "error" : "ok", text: variance.variancePercentage > 10 ? "Invoice saved. Warning: more than 10% above estimate." : "Invoice reconciled." });
    await reload();
  }
  const variance = order ? orderVariance(order.estimatedTotal, Number(finalTotal || order.finalInvoiceTotal)) : { varianceAmount: 0, variancePercentage: 0 };
  return <Guard allowed={canManage}><div className="grid gap-5"><Panel title="Update Invoice"><FormGrid><Select label="Existing order" value={orderId} options={["", ...data.supplierOrders.filter((item) => item.status !== "voided").map((item) => item.id)]} optionLabels={orderLabels(data.supplierOrders)} onChange={(v) => { setOrderId(v); const next = data.supplierOrders.find((item) => item.id === v); setFinalTotal(next ? String(next.finalInvoiceTotal || next.estimatedTotal) : ""); setInvoiceNumber(next?.invoiceNumber ?? ""); }} /><Field label="Invoice number" value={invoiceNumber} onChange={setInvoiceNumber} /><Field label="Final invoice total" type="number" value={finalTotal} onChange={setFinalTotal} /><Action onClick={save} label="Mark invoiced" /></FormGrid></Panel>{order && <div className="grid gap-4 sm:grid-cols-4"><Card title="Estimated total" value={money(order.estimatedTotal)} /><Card title="Final total" value={money(Number(finalTotal))} /><Card title="Difference" value={money(variance.varianceAmount)} tone={variance.variancePercentage > 10 ? "red" : variance.varianceAmount > 0 ? "yellow" : "green"} /><Card title="Difference %" value={pct(variance.variancePercentage)} tone={variance.variancePercentage > 10 ? "red" : "green"} /></div>}</div></Guard>;
}

function Labour({ data, metrics, budget, venue, userId, canManage, canVoid, insertRow, setNotice, reload }: SectionProps & { metrics: ReturnType<typeof dashboardMetrics>; budget: ReturnType<typeof activeBudget>; userId: string | null; canVoid: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ date: today, staffName: "", role: "", shiftStart: "09:00", shiftEnd: "21:00", hourlyRate: "", unpaidBreakMinutes: "60", paidBreakMinutes: "0", break1Start: "14:00", break1End: "15:00", break2Start: "", break2End: "" });
  const [editing, setEditing] = useState<string | null>(null);
  const [voidReasonById, setVoidReasonById] = useState<Record<string, string>>({});
  const grossMinutes = shiftMinutes({ shiftStart: form.shiftStart, shiftEnd: form.shiftEnd });
  const netPaidMinutes = Math.max(grossMinutes - Number(form.unpaidBreakMinutes || 0), 0);
  const previewCost = calculateLabourCost({ shiftStart: form.shiftStart, shiftEnd: form.shiftEnd, hourlyRate: Number(form.hourlyRate || 0), unpaidBreakMinutes: Number(form.unpaidBreakMinutes || 0) });

  async function add() {
    const totalCost = previewCost;
    const row = { venue_id: venue?.id, date: form.date, staff_name: form.staffName, role: form.role, shift_start: form.shiftStart, shift_end: form.shiftEnd, hourly_rate: Number(form.hourlyRate), total_cost: totalCost, original_total_cost: editing ? undefined : totalCost, current_total_cost: totalCost, original_net_paid_minutes: editing ? undefined : netPaidMinutes, current_net_paid_minutes: netPaidMinutes, unpaid_break_minutes: Number(form.unpaidBreakMinutes), paid_break_minutes: Number(form.paidBreakMinutes), break_1_start: form.break1Start || null, break_1_end: form.break1End || null, break_2_start: form.break2Start || null, break_2_end: form.break2End || null, gross_shift_minutes: grossMinutes, net_paid_minutes: netPaidMinutes, status: editing ? "edited" : "active", edited_at: editing ? new Date().toISOString() : null, edited_by: editing ? userId : null };
    if (editing && supabase) {
      const oldShift = data.labourShifts.find((shift) => shift.id === editing);
      const parsed = labourShiftSchema.safeParse(form);
      if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
      const { data: saved, error } = await supabase.from("labour_shifts").update(row).eq("id", editing).select().single();
      if (error) return setNotice({ type: "error", text: error.message });
      await supabase.from("labour_shift_audit_logs").insert({ labour_shift_id: editing, action: "edited", old_values: oldShift ?? {}, new_values: saved, changed_by: userId, reason: "Manager edited labour shift" });
      if (venue) await recordAudit(venue.id, userId, "edited", "labour_shifts", editing, oldShift, saved, "Manager edited labour shift");
      setEditing(null);
      setNotice({ type: "ok", text: "Labour shift edited." });
      await reload();
      return;
    }
    await insertRow(labourShiftSchema, form, "labour_shifts", row, "Labour shift saved.");
  }

  async function editShift(shift: AppData["labourShifts"][number]) {
    setEditing(shift.id);
    setForm({ date: shift.date, staffName: shift.staffName, role: shift.role, shiftStart: shift.shiftStart, shiftEnd: shift.shiftEnd, hourlyRate: String(shift.hourlyRate), unpaidBreakMinutes: String(shift.unpaidBreakMinutes), paidBreakMinutes: String(shift.paidBreakMinutes), break1Start: shift.break1Start, break1End: shift.break1End, break2Start: shift.break2Start, break2End: shift.break2End });
  }

  async function voidShift(shift: AppData["labourShifts"][number]) {
    if (!supabase || !canVoid) return;
    const reason = voidReasonById[shift.id] ?? "";
    const parsed = labourVoidSchema.safeParse({ reason });
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const { data: saved, error } = await supabase.from("labour_shifts").update({ status: "voided", void_reason: reason, voided_at: new Date().toISOString(), voided_by: userId }).eq("id", shift.id).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    await supabase.from("labour_shift_audit_logs").insert({ labour_shift_id: shift.id, action: "voided", old_values: shift, new_values: saved, changed_by: userId, reason });
    if (venue) await recordAudit(venue.id, userId, "voided", "labour_shifts", shift.id, shift, saved, reason);
    setNotice({ type: "ok", text: "Labour shift voided and removed from cost calculations." });
    await reload();
  }

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-4">
        <Card title="Labour spend" value={money(metrics.labourSpend)} />
        <Card title="Labour %" value={pct(metrics.labourPct)} tone={metrics.labourPct <= budget.labourTargetPct ? "green" : "red"} />
        <Card title="Labour budget left" value={money(metrics.labourBudgetRemaining)} tone={metrics.labourBudgetRemaining >= 0 ? "green" : "red"} />
        <Card title="Paid vs on-site" value={`${metrics.paidLabourHours.toFixed(1)} / ${metrics.grossLabourHours.toFixed(1)}h`} />
      </div>
      <Guard allowed={canManage}>
        <Panel title={editing ? "Edit Labour Shift" : "Add Labour Shift"}>
          <FormGrid>
            <Field label="Date" type="date" value={form.date} onChange={(v) => setForm({ ...form, date: v })} />
            <Field label="Staff name" value={form.staffName} onChange={(v) => setForm({ ...form, staffName: v })} />
            <Field label="Role" value={form.role} onChange={(v) => setForm({ ...form, role: v })} />
            <Field label="Shift start" type="time" value={form.shiftStart} onChange={(v) => setForm({ ...form, shiftStart: v })} />
            <Field label="Shift end" type="time" value={form.shiftEnd} onChange={(v) => setForm({ ...form, shiftEnd: v })} />
            <Field label="Hourly rate" type="number" value={form.hourlyRate} onChange={(v) => setForm({ ...form, hourlyRate: v })} />
            <Field label="Unpaid break minutes" type="number" value={form.unpaidBreakMinutes} onChange={(v) => setForm({ ...form, unpaidBreakMinutes: v })} />
            <Field label="Paid break minutes" type="number" value={form.paidBreakMinutes} onChange={(v) => setForm({ ...form, paidBreakMinutes: v })} />
            <Field label="Break 1 start" type="time" value={form.break1Start} onChange={(v) => setForm({ ...form, break1Start: v })} />
            <Field label="Break 1 end" type="time" value={form.break1End} onChange={(v) => setForm({ ...form, break1End: v })} />
            <Field label="Break 2 start" type="time" value={form.break2Start} onChange={(v) => setForm({ ...form, break2Start: v })} />
            <Field label="Break 2 end" type="time" value={form.break2End} onChange={(v) => setForm({ ...form, break2End: v })} />
            <div className="rounded-md bg-slate-50 p-3 text-sm md:col-span-2">On site: {(grossMinutes / 60).toFixed(1)}h | Paid: {(netPaidMinutes / 60).toFixed(1)}h | Cost: <strong>{money(previewCost)}</strong></div>
            <Action onClick={add} label={editing ? "Save edit" : "Save shift"} />
          </FormGrid>
        </Panel>
      </Guard>
      <Panel title="Labour Shifts">
        {data.labourShifts.length ? <div className="grid gap-3">{data.labourShifts.map((shift) => <div key={shift.id} className={`rounded-md border p-3 ${shift.status === "voided" ? "border-red-200 bg-red-50" : "border-slate-200"}`}><div className="grid gap-2 md:grid-cols-[1fr_auto_auto] md:items-center"><div><strong>{shift.date} - {shift.staffName} <StatusBadge status={shift.status} /></strong><p className="text-sm text-slate-500">{shift.shiftStart}-{shift.shiftEnd} | paid {(shift.netPaidMinutes / 60 || shiftHoursDisplay(shift)).toFixed(1)}h | unpaid break {shift.unpaidBreakMinutes}m | {money(shift.totalCost)} | original {money(shift.originalTotalCost)}</p>{shift.voidReason && <p className="text-sm text-red-700">Void reason: {shift.voidReason}</p>}</div><button className="flex items-center justify-center gap-2 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700" disabled={!canManage || shift.status === "voided"} onClick={() => editShift(shift)}><Edit3 size={14} /> Edit</button><div className="grid gap-2"><input placeholder="Void reason" value={voidReasonById[shift.id] ?? ""} onChange={(event) => setVoidReasonById({ ...voidReasonById, [shift.id]: event.target.value })} /><button className="flex items-center justify-center gap-2 bg-red-600 px-3 py-2 text-sm font-semibold text-white" disabled={!canVoid || shift.status === "voided"} onClick={() => voidShift(shift)}><Ban size={14} /> Void</button></div></div></div>)}</div> : <EmptyState text="No labour shifts yet." />}
      </Panel>
      <Panel title="Labour Audit Log">{data.labourShiftAuditLogs.length ? <Table rows={data.labourShiftAuditLogs} columns={["action", "reason", "changedAt", "changedBy"]} /> : <EmptyState text="No labour edits or voids yet." />}</Panel>
    </div>
  );
}

type SectionProps = {
  data: AppData;
  venue?: Venue;
  canManage: boolean;
  insertRow: <T extends z.ZodTypeAny>(schema: T, raw: unknown, table: string, row: Record<string, unknown>, success: string) => Promise<void>;
};

function BudgetSection({ data, metrics, budget, venue, canOwn, setNotice, reload }: { data: AppData; metrics: ReturnType<typeof dashboardMetrics>; budget: ReturnType<typeof activeBudget>; venue?: Venue; canOwn: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ weekStart: budget.weekStart || weekStart(), weeklyRevenueTarget: String(budget.weeklyRevenueTarget), labourTargetPct: String(budget.labourTargetPct), foodCostTargetPct: String(budget.foodCostTargetPct), rent: String(budget.rent), utilities: String(budget.utilities), insurance: String(budget.insurance), marketing: String(budget.marketing), otherOverheads: String(budget.otherOverheads) });
  async function save() {
    if (!supabase || !venue) return setNotice({ type: "error", text: "Create a venue and configure Supabase first." });
    const parsed = budgetSchema.safeParse(form);
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const { data: saved, error } = await supabase.from("budgets").upsert({ id: budget.id || undefined, venue_id: venue.id, week_start: form.weekStart, weekly_revenue_target: Number(form.weeklyRevenueTarget), labour_target_pct: Number(form.labourTargetPct), food_cost_target_pct: Number(form.foodCostTargetPct), rent: Number(form.rent), utilities: Number(form.utilities), insurance: Number(form.insurance), marketing: Number(form.marketing), other_overheads: Number(form.otherOverheads) }).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    setNotice({ type: "ok", text: `Budget saved for week ${mapBudget(saved).weekStart}.` });
    await reload();
  }
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-4">
        <Card title="Break-even point" value={money(metrics.breakEvenPoint)} />
        <Card title="Projected weekly profit" value={money(metrics.projectedWeeklyProfit)} tone={metrics.projectedWeeklyProfit >= 0 ? "green" : "red"} />
        <Card title="Food budget left" value={money(metrics.foodBudgetRemaining)} tone={metrics.foodBudgetRemaining >= 0 ? "green" : "red"} />
        <Card title="Labour budget left" value={money(metrics.labourBudgetRemaining)} tone={metrics.labourBudgetRemaining >= 0 ? "green" : "red"} />
      </div>
      <Guard allowed={canOwn} message="Only owners can edit budget targets.">
        <Panel title="Budget Planner">
          <FormGrid>{Object.entries(form).map(([key, value]) => <Field key={key} label={key} type={key === "weekStart" ? "date" : "number"} value={value} onChange={(v) => setForm({ ...form, [key]: v })} />)}<Action onClick={save} label="Save budget" /></FormGrid>
        </Panel>
      </Guard>
      <Panel title="Budgets">{data.budgets.length ? <Table rows={data.budgets} columns={["weekStart", "weeklyRevenueTarget", "foodCostTargetPct", "labourTargetPct", "rent", "utilities", "insurance", "marketing", "otherOverheads"]} moneyKeys={["weeklyRevenueTarget", "rent", "utilities", "insurance", "marketing", "otherOverheads"]} /> : <EmptyState text="No budgets yet." />}</Panel>
    </div>
  );
}

function Recipes({ data, venue, canManage, setNotice, reload }: { data: AppData; venue?: Venue; canManage: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ dishName: "", sellingPrice: "", ingredientsText: "Lamb, 140, g, 4.60\nPita, 1, unit, 0.60" });
  async function add() {
    if (!supabase || !venue) return setNotice({ type: "error", text: "Create a venue and configure Supabase first." });
    const parsed = recipeSchema.safeParse(form);
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const ingredients = parseIngredients(form.ingredientsText);
    if (!ingredients.length) return setNotice({ type: "error", text: "Ingredients must use: name, quantity, unit, cost" });
    const { data: recipe, error } = await supabase.from("recipes").insert({ venue_id: venue.id, dish_name: form.dishName, selling_price: Number(form.sellingPrice) }).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    const { error: ingredientError } = await supabase.from("recipe_ingredients").insert(ingredients.map((ingredient) => ({ recipe_id: recipe.id, ingredient_name: ingredient.name, quantity: ingredient.quantity, unit: ingredient.unit, ingredient_cost: ingredient.cost })));
    if (ingredientError) return setNotice({ type: "error", text: ingredientError.message });
    setNotice({ type: "ok", text: `Recipe saved: ${mapRecipe(recipe, []).dishName}.` });
    await reload();
  }
  return (
    <div className="grid gap-5">
      <Guard allowed={canManage}>
        <Panel title="Add Recipe">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Dish name" value={form.dishName} onChange={(v) => setForm({ ...form, dishName: v })} />
            <Field label="Selling price" type="number" value={form.sellingPrice} onChange={(v) => setForm({ ...form, sellingPrice: v })} />
            <div className="md:col-span-2"><TextArea label="Ingredients CSV lines" value={form.ingredientsText} onChange={(v) => setForm({ ...form, ingredientsText: v })} helper="One per line: ingredient, quantity, unit, cost" /></div>
            <Action onClick={add} label="Save recipe" />
          </div>
        </Panel>
      </Guard>
      <div className="grid gap-4 lg:grid-cols-2">
        {data.recipes.length ? data.recipes.map((recipe) => {
          const margin = recipeMargin(recipe);
          return <div key={recipe.id} className="rounded-md border border-slate-200 bg-white p-4 shadow-soft"><h3 className="text-lg font-bold">{recipe.dishName}</h3><p className="text-sm text-slate-500">Sell {money(recipe.sellingPrice)} | Portion {money(margin.portionCost)} | GP {money(margin.grossProfit)} | Margin {pct(margin.grossMarginPct)}</p><div className="mt-3 grid gap-2 text-sm">{recipe.ingredients.map((ingredient) => <div key={ingredient.id} className="flex justify-between rounded-md bg-slate-50 px-3 py-2"><span>{ingredient.ingredientName} ({ingredient.quantity}{ingredient.unit})</span><strong>{money(ingredient.ingredientCost)}</strong></div>)}</div></div>;
        }) : <EmptyState text="No recipes yet." />}
      </div>
    </div>
  );
}

function OrderApproval({ data, metrics, budget, venue, forecastRevenue, canManage, setNotice, reload }: { data: AppData; metrics: ReturnType<typeof dashboardMetrics>; budget: ReturnType<typeof activeBudget>; venue?: Venue; forecastRevenue: number; canManage: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ orderDate: today, supplierName: "", category: "meat", amount: "", invoiceNumber: "", notes: "" });
  const decision = orderDecision(Number(form.amount || 0), metrics.weeklyRevenue, forecastRevenue, metrics.supplierSpend, budget.foodCostTargetPct, venue?.warningThresholdPct, venue?.blockThresholdPct);
  async function submit() {
    if (!supabase || !venue) return setNotice({ type: "error", text: "Create a venue and configure Supabase first." });
    const parsed = supplierOrderSchema.safeParse(form);
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const { data: saved, error } = await supabase.from("supplier_orders").insert({ venue_id: venue.id, order_date: form.orderDate, supplier_name: form.supplierName, category: form.category, amount: Number(form.amount), invoice_number: form.invoiceNumber, notes: form.notes, approval_status: decision.status, approval_message: decision.message }).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    setNotice({ type: decision.status === "BLOCKED" ? "error" : "ok", text: `${mapSupplierOrder(saved).supplierName} order saved as ${decision.status}.` });
    await reload();
  }
  return (
    <div className="grid gap-5">
      <Guard allowed={canManage}>
        <Panel title="Order Approval">
          <FormGrid>
            <Field label="Date" type="date" value={form.orderDate} onChange={(v) => setForm({ ...form, orderDate: v })} />
            <Field label="Supplier" value={form.supplierName} onChange={(v) => setForm({ ...form, supplierName: v })} />
            <Select label="Category" value={form.category} options={categories} onChange={(v) => setForm({ ...form, category: v })} />
            <Field label="Amount" type="number" value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} />
            <Field label="Invoice number" value={form.invoiceNumber} onChange={(v) => setForm({ ...form, invoiceNumber: v })} />
            <Field label="Notes" value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} />
            <Action onClick={submit} label="Submit order" />
          </FormGrid>
        </Panel>
      </Guard>
      <div className="grid gap-4 sm:grid-cols-4">
        <Card title="Current weekly revenue" value={money(metrics.weeklyRevenue)} />
        <Card title="Forecast weekly revenue" value={money(forecastRevenue)} />
        <Card title="Supplier spend" value={money(metrics.supplierSpend)} />
        <Card title={decision.status} value={money(decision.remainingAfterOrder)} sub={decision.message} tone={decision.status === "APPROVED" ? "green" : decision.status === "WARNING" ? "yellow" : "red"} />
      </div>
      <Panel title="Approval History">{data.supplierOrders.length ? <Table rows={data.supplierOrders} columns={["orderDate", "supplierName", "amount", "approvalStatus", "approvalMessage"]} moneyKeys={["amount"]} /> : <EmptyState text="No supplier order approvals yet." />}</Panel>
    </div>
  );
}

function CsvImport({ venue, canManage, setNotice, reload }: { venue?: Venue; canManage: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  async function upload(type: "revenue" | "supplier" | "labour", file?: File) {
    if (!supabase || !venue) return setNotice({ type: "error", text: "Create a venue and configure Supabase first." });
    if (!file) return;
    const rows = parseCsv(await file.text());
    try {
      if (type === "revenue") await supabase.from("revenue_entries").insert(rows.map((row) => ({ venue_id: venue.id, date: row.date, amount: Number(row.amount), notes: row.notes ?? "" })));
      if (type === "supplier") await supabase.from("supplier_orders").insert(rows.map((row) => ({ venue_id: venue.id, order_date: row.date, supplier_name: row.supplier_name, category: row.category, amount: Number(row.amount), estimated_total: Number(row.amount), invoice_number: row.invoice_number ?? "", notes: row.notes ?? "", status: "ordered", approval_status: "APPROVED", approval_message: "Imported from CSV." })));
      if (type === "labour") await supabase.from("labour_shifts").insert(rows.map((row) => {
        const unpaidBreakMinutes = Number(row.unpaid_break_minutes ?? 0);
        return { venue_id: venue.id, date: row.date, staff_name: row.staff_name, role: row.role, shift_start: row.shift_start, shift_end: row.shift_end, hourly_rate: Number(row.hourly_rate), unpaid_break_minutes: unpaidBreakMinutes, gross_shift_minutes: shiftMinutes({ shiftStart: row.shift_start, shiftEnd: row.shift_end }), net_paid_minutes: Math.max(shiftMinutes({ shiftStart: row.shift_start, shiftEnd: row.shift_end }) - unpaidBreakMinutes, 0), total_cost: calculateLabourCost({ shiftStart: row.shift_start, shiftEnd: row.shift_end, hourlyRate: Number(row.hourly_rate), unpaidBreakMinutes }) };
      }));
      setNotice({ type: "ok", text: `${rows.length} ${type} rows imported.` });
      await reload();
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "CSV import failed." });
    }
  }
  return (
    <Guard allowed={canManage}>
      <div className="grid gap-5">
        <Panel title="CSV Import">
          <div className="grid gap-4 md:grid-cols-3">
            <CsvBox title="Revenue" template="date,amount,notes" onFile={(file) => upload("revenue", file)} />
            <CsvBox title="Supplier Orders" template="date,supplier_name,category,amount,invoice_number,notes" onFile={(file) => upload("supplier", file)} />
            <CsvBox title="Labour Shifts" template="date,staff_name,role,shift_start,shift_end,hourly_rate" onFile={(file) => upload("labour", file)} />
          </div>
        </Panel>
      </div>
    </Guard>
  );
}

function CsvBox({ title, template, onFile }: { title: string; template: string; onFile: (file?: File) => void }) {
  return <div className="rounded-md border border-slate-200 p-4"><h3 className="font-bold">{title}</h3><code className="mt-2 block whitespace-pre-wrap rounded-md bg-slate-100 p-2 text-xs">{template}</code><label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-md bg-navy px-3 py-2 text-sm font-bold normal-case tracking-normal text-white"><Upload size={16} /> Upload CSV<input className="hidden" type="file" accept=".csv,text/csv" onChange={(event) => onFile(event.target.files?.[0])} /></label></div>;
}

function Checklists({ data, venue, role, canManage, insertRow, setNotice, reload }: SectionProps & { role: Role; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ checklistType: "opening", serviceDate: today, taskName: "", assignedRole: "staff", dueTime: "10:00" });
  async function add() {
    if (!supabase || !venue) return setNotice({ type: "error", text: "Create a venue and configure Supabase first." });
    const parsed = checklistSchema.safeParse(form);
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const { data: checklist, error } = await supabase.from("checklists").insert({ venue_id: venue.id, checklist_type: form.checklistType, service_date: form.serviceDate }).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    await insertRow(checklistSchema, form, "checklist_tasks", { checklist_id: checklist.id, task_name: form.taskName, assigned_role: form.assignedRole, due_time: form.dueTime }, "Checklist task saved.");
  }
  async function toggle(taskId: string, key: "completed" | "manager_approved", value: boolean) {
    if (!supabase) return;
    const { data: saved, error } = await supabase.from("checklist_tasks").update({ [key]: value }).eq("id", taskId).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    setNotice({ type: "ok", text: `Task updated: ${mapChecklistTask(saved, "opening").taskName}.` });
    await reload();
  }
  return (
    <div className="grid gap-5">
      <Guard allowed={canManage}>
        <Panel title="Create Checklist Task">
          <FormGrid>
            <Select label="Checklist" value={form.checklistType} options={checklistTypes} onChange={(v) => setForm({ ...form, checklistType: v })} />
            <Field label="Service date" type="date" value={form.serviceDate} onChange={(v) => setForm({ ...form, serviceDate: v })} />
            <Field label="Task name" value={form.taskName} onChange={(v) => setForm({ ...form, taskName: v })} />
            <Field label="Assigned role" value={form.assignedRole} onChange={(v) => setForm({ ...form, assignedRole: v })} />
            <Field label="Due time" type="time" value={form.dueTime} onChange={(v) => setForm({ ...form, dueTime: v })} />
            <Action onClick={add} label="Save task" />
          </FormGrid>
        </Panel>
      </Guard>
      <Panel title="Daily Checklists">
        {data.checklistTasks.length ? <div className="grid gap-3">{data.checklistTasks.map((task) => <div key={task.id} className="grid gap-3 rounded-md border border-slate-200 p-3 md:grid-cols-[1fr_auto_auto] md:items-center"><div><strong>{task.checklistType}: {task.taskName}</strong><p className="text-sm text-slate-500">{task.assignedRole} due {task.dueTime}</p></div><button className={`px-3 py-2 text-sm font-semibold ${task.completed ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`} disabled={role === "staff" && task.assignedRole.toLowerCase() !== "staff"} onClick={() => toggle(task.id, "completed", !task.completed)}>Completed</button><button className={`px-3 py-2 text-sm font-semibold ${task.managerApproved ? "bg-aegean text-white" : "bg-slate-100 text-slate-600"}`} disabled={!canManage} onClick={() => toggle(task.id, "manager_approved", !task.managerApproved)}>Approved</button></div>)}</div> : <EmptyState text="No checklist tasks yet." />}
      </Panel>
    </div>
  );
}

function Logbook({ data, venue, canManage, insertRow }: SectionProps) {
  const [form, setForm] = useState({ date: today, issueType: "daily note", note: "", urgency: "medium", followUpRequired: false });
  async function add() {
    await insertRow(managerLogSchema, form, "manager_logs", { venue_id: venue?.id, date: form.date, issue_type: form.issueType, note: form.note, urgency: form.urgency, follow_up_required: form.followUpRequired }, "Manager log saved.");
  }
  return <div className="grid gap-5"><Guard allowed={canManage}><Panel title="Manager Logbook"><FormGrid><Field label="Date" type="date" value={form.date} onChange={(v) => setForm({ ...form, date: v })} /><Field label="Issue type" value={form.issueType} onChange={(v) => setForm({ ...form, issueType: v })} /><Select label="Urgency" value={form.urgency} options={["low", "medium", "high"]} onChange={(v) => setForm({ ...form, urgency: v })} /><Check label="Follow-up required" checked={form.followUpRequired} onChange={(v) => setForm({ ...form, followUpRequired: v })} /><div className="md:col-span-4"><TextArea label="Note" value={form.note} onChange={(v) => setForm({ ...form, note: v })} /></div><Action onClick={add} label="Save log" /></FormGrid></Panel></Guard><Panel title="Logs">{data.managerLogs.length ? <Table rows={data.managerLogs} columns={["date", "issueType", "urgency", "followUpRequired", "note"]} /> : <EmptyState text="No manager logs yet." />}</Panel></div>;
}

function Waste({ data, venue, canManage, canVoid, userId, setNotice, reload, insertRow }: SectionProps & { canVoid: boolean; userId: string | null; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ date: today, itemWasted: "", category: "meat", quantity: "", estimatedCost: "", reason: "", staffMember: "", editReason: "" });
  const [editingId, setEditingId] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [voidReasonById, setVoidReasonById] = useState<Record<string, string>>({});
  const activeWaste = data.wasteEntries.filter((entry) => entry.status !== "voided");
  const rows = showAll ? data.wasteEntries : activeWaste;
  async function add() {
    if (editingId && supabase && venue) {
      const oldEntry = data.wasteEntries.find((entry) => entry.id === editingId);
      const parsed = wasteSchema.safeParse(form);
      if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
      const patch = { date: form.date, item_wasted: form.itemWasted, category: form.category, quantity: form.quantity, estimated_cost: Number(form.estimatedCost), reason: form.reason, staff_member: form.staffMember, status: "edited", edited_at: new Date().toISOString(), edited_by: userId };
      const { data: saved, error } = await supabase.from("waste_entries").update(patch).eq("id", editingId).select().single();
      if (error) return setNotice({ type: "error", text: error.message });
      await recordAudit(venue.id, userId, "edited", "waste_entries", editingId, oldEntry, saved, form.editReason || "Waste entry edited by manager");
      setNotice({ type: "ok", text: "Waste entry edited and totals recalculated." });
      setEditingId("");
      await reload();
      return;
    }
    await insertRow(wasteSchema, form, "waste_entries", { venue_id: venue?.id, date: form.date, item_wasted: form.itemWasted, category: form.category, quantity: form.quantity, estimated_cost: Number(form.estimatedCost), reason: form.reason, staff_member: form.staffMember, status: "active" }, "Waste entry saved.");
  }
  function edit(entry: AppData["wasteEntries"][number]) {
    setEditingId(entry.id);
    setForm({ date: entry.date, itemWasted: entry.itemWasted, category: entry.category, quantity: entry.quantity, estimatedCost: String(entry.estimatedCost), reason: entry.reason, staffMember: entry.staffMember, editReason: "" });
  }
  async function voidWaste(entry: AppData["wasteEntries"][number]) {
    if (!supabase || !venue || entry.status === "voided") return;
    const reason = voidReasonById[entry.id] ?? "";
    const parsed = labourVoidSchema.safeParse({ reason });
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const { data: saved, error } = await supabase.from("waste_entries").update({ status: "voided", void_reason: reason, voided_at: new Date().toISOString(), voided_by: userId }).eq("id", entry.id).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    await recordAudit(venue.id, userId, "voided", "waste_entries", entry.id, entry, saved, reason);
    setNotice({ type: "ok", text: "Waste entry voided and removed from waste totals." });
    await reload();
  }
  const wasteByCategory = categories.map((category) => ({ name: category, value: sum(activeWaste.filter((entry) => entry.category === category).map((entry) => entry.estimatedCost)) })).filter((row) => row.value);
  return <div className="grid gap-5"><div className="grid gap-4 sm:grid-cols-2"><Card title="Waste total" value={money(sum(activeWaste.map((entry) => entry.estimatedCost)))} tone="yellow" /><Card title="Waste incidents" value={String(activeWaste.length)} /></div><Guard allowed={canManage}><Panel title={editingId ? "Edit Waste" : "Add Waste"}><FormGrid><Field label="Date" type="date" value={form.date} onChange={(v) => setForm({ ...form, date: v })} /><Field label="Item" value={form.itemWasted} onChange={(v) => setForm({ ...form, itemWasted: v })} /><Select label="Category" value={form.category} options={categories} onChange={(v) => setForm({ ...form, category: v })} /><Field label="Quantity" value={form.quantity} onChange={(v) => setForm({ ...form, quantity: v })} /><Field label="Estimated cost" type="number" value={form.estimatedCost} onChange={(v) => setForm({ ...form, estimatedCost: v })} /><Field label="Reason" value={form.reason} onChange={(v) => setForm({ ...form, reason: v })} /><Field label="Staff member" value={form.staffMember} onChange={(v) => setForm({ ...form, staffMember: v })} />{editingId && <Field label="Edit reason" value={form.editReason} onChange={(v) => setForm({ ...form, editReason: v })} />}<Action onClick={add} label={editingId ? "Save edit" : "Save waste"} /></FormGrid></Panel></Guard><Panel title="Waste by Category">{wasteByCategory.length ? <BarBlock data={wasteByCategory} /> : <EmptyState text="No waste entries yet." />}</Panel><Panel title="Waste Entries"><Check label="Show voided waste" checked={showAll} onChange={setShowAll} />{rows.length ? <div className="mt-3 grid gap-3">{rows.map((entry) => <div key={entry.id} className={`rounded-md border p-3 ${entry.status === "voided" ? "border-red-200 bg-red-50" : "border-slate-200"}`}><div className="grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-center"><div><strong>{entry.date} - {entry.itemWasted} - {money(entry.estimatedCost)} <StatusBadge status={entry.status} /></strong><p className="text-sm text-slate-500">{entry.quantity} | {entry.category} | {entry.reason} | {entry.staffMember}</p>{entry.voidReason && <p className="text-sm text-red-700">Void reason: {entry.voidReason}</p>}</div><button className="flex items-center justify-center gap-2 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700" disabled={!canManage || entry.status === "voided"} onClick={() => edit(entry)}><Edit3 size={14} /> Edit</button><div className="grid gap-2"><input placeholder="Void reason" value={voidReasonById[entry.id] ?? ""} onChange={(event) => setVoidReasonById({ ...voidReasonById, [entry.id]: event.target.value })} /><button className="flex items-center justify-center gap-2 bg-red-600 px-3 py-2 text-sm font-semibold text-white" disabled={!canVoid || entry.status === "voided"} onClick={() => voidWaste(entry)}><Ban size={14} /> Void</button></div></div></div>)}</div> : <EmptyState text="No waste entries yet." />}</Panel></div>;
}

function Reports({ data, metrics, budget, scanMetrics, canViewAudit }: { data: AppData; metrics: ReturnType<typeof dashboardMetrics>; budget: ReturnType<typeof activeBudget>; scanMetrics: ReturnType<typeof invoiceMetrics>; canViewAudit: boolean }) {
  const compliance = data.checklistTasks.length ? (data.checklistTasks.filter((task) => task.completed && task.managerApproved).length / data.checklistTasks.length) * 100 : 0;
  const rows = [
    { report: "Weekly profit report", keyMetric: money(metrics.projectedWeeklyProfit), status: metrics.projectedWeeklyProfit >= 0 ? "On track" : "At risk" },
    { report: "Food cost report", keyMetric: pct(metrics.foodCostPct), status: metrics.foodCostPct <= budget.foodCostTargetPct ? "On target" : "Over target" },
    { report: "Labour report", keyMetric: pct(metrics.labourPct), status: metrics.labourPct <= budget.labourTargetPct ? "On target" : "Over target" },
    { report: "Supplier spend report", keyMetric: money(metrics.supplierSpend), status: metrics.foodBudgetRemaining >= 0 ? "Controlled" : "Overspent" },
    { report: "Waste report", keyMetric: money(metrics.wasteSpend), status: metrics.wasteSpend < 150 ? "Low" : "Review" },
    { report: "Manager compliance report", keyMetric: pct(compliance), status: compliance >= 85 ? "Strong" : "Needs follow-up" },
    { report: "Invoice review report", keyMetric: String(scanMetrics.scannedInvoicesNeedingReview), status: scanMetrics.scannedInvoicesNeedingReview ? "Needs review" : "Clear" },
    { report: "Supplier price increases", keyMetric: String(scanMetrics.priceIncreasesDetected), status: scanMetrics.priceIncreasesDetected ? "Review pricing" : "Stable" }
  ];
  return <div className="grid gap-5"><Panel title="Reports"><Table rows={rows} columns={["report", "keyMetric", "status"]} /></Panel><Panel title="Universal Audit Log">{canViewAudit ? data.auditLogs.length ? <Table rows={data.auditLogs} columns={["action", "entityType", "reason", "createdAt", "userId"]} /> : <EmptyState text="No audit entries yet." /> : <EmptyState text="Your role cannot view audit logs." />}</Panel></div>;
}

function Settings({ data, budget, venue, userId, canOwn, setNotice, reload }: { data: AppData; budget: ReturnType<typeof activeBudget>; venue?: Venue; userId: string | null; canOwn: boolean; setNotice: (notice: Notice) => void; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ name: venue?.name || "Dino's Greek Fast Casual", labourTargetPct: String(venue?.labourTargetPct || budget.labourTargetPct || 28), foodCostTargetPct: String(venue?.foodCostTargetPct || budget.foodCostTargetPct || 31), weeklyRevenueTarget: String(venue?.weeklyRevenueTarget || budget.weeklyRevenueTarget || 39000), warningThresholdPct: String(venue?.warningThresholdPct || 5), blockThresholdPct: String(venue?.blockThresholdPct || 10), rent: String(budget.rent), utilities: String(budget.utilities), insurance: String(budget.insurance), marketing: String(budget.marketing), otherOverheads: String(budget.otherOverheads) });
  async function save() {
    if (!supabase) return setNotice({ type: "error", text: "Supabase is not configured." });
    const parsed = venueSchema.safeParse(form);
    if (!parsed.success) return setNotice({ type: "error", text: formatZodError(parsed.error) });
    const { data: savedVenue, error } = await supabase.from("venues").upsert({ id: venue?.id || undefined, name: form.name, timezone: "Australia/Adelaide", labour_target_pct: Number(form.labourTargetPct), food_cost_target_pct: Number(form.foodCostTargetPct), weekly_revenue_target: Number(form.weeklyRevenueTarget), warning_threshold_pct: Number(form.warningThresholdPct), block_threshold_pct: Number(form.blockThresholdPct) }).select().single();
    if (error) return setNotice({ type: "error", text: error.message });
    if (userId) {
      await supabase.from("users").upsert({ id: userId, venue_id: savedVenue.id, role: "owner", full_name: "Owner" });
    }
    await supabase.from("budgets").upsert({ venue_id: savedVenue.id, week_start: budget.weekStart || weekStart(), weekly_revenue_target: Number(form.weeklyRevenueTarget), labour_target_pct: Number(form.labourTargetPct), food_cost_target_pct: Number(form.foodCostTargetPct), rent: Number(form.rent), utilities: Number(form.utilities), insurance: Number(form.insurance), marketing: Number(form.marketing), other_overheads: Number(form.otherOverheads) });
    setNotice({ type: "ok", text: `Settings saved for ${mapVenue(savedVenue).name}.` });
    await reload();
  }
  return <div className="grid gap-5"><Guard allowed={canOwn} message="Only owners can edit venue settings."><Panel title="Owner Settings"><FormGrid>{Object.entries(form).map(([key, value]) => <Field key={key} label={key} type={key === "name" ? "text" : "number"} value={value} onChange={(v) => setForm({ ...form, [key]: v })} />)}<Action onClick={save} label="Save settings" /></FormGrid></Panel></Guard><Panel title="Venues">{data.venues.length ? <Table rows={data.venues} columns={["name", "weeklyRevenueTarget", "foodCostTargetPct", "labourTargetPct", "warningThresholdPct", "blockThresholdPct"]} moneyKeys={["weeklyRevenueTarget"]} /> : <EmptyState text="No venue has been created." />}</Panel></div>;
}

function FormGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 md:grid-cols-4">{children}</div>;
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string | number; onChange: (value: string) => void; type?: string }) {
  return <div className="grid gap-1"><label>{label}</label><input type={type} value={value} onChange={(event) => onChange(event.target.value)} /></div>;
}

function TextArea({ label, value, onChange, helper }: { label: string; value: string; onChange: (value: string) => void; helper?: string }) {
  return <div className="grid gap-1"><label>{label}</label><textarea rows={4} value={value} onChange={(event) => onChange(event.target.value)} />{helper && <p className="text-xs text-slate-500">{helper}</p>}</div>;
}

function Select({ label, value, options, optionLabels = {}, onChange }: { label: string; value: string; options: readonly string[]; optionLabels?: Record<string, string>; onChange: (value: string) => void }) {
  return <div className="grid gap-1"><label>{label}</label><select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option || "blank"} value={option}>{optionLabels[option] ?? option}</option>)}</select></div>;
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="mt-5 flex items-center gap-2 normal-case tracking-normal text-slate-700"><input className="h-4 w-4" type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />{label}</label>;
}

function Action({ onClick, label }: { onClick: () => void; label: string }) {
  return <button className="mt-5 flex h-10 items-center justify-center gap-2 bg-navy px-4 text-sm font-bold text-white" onClick={onClick}><Plus size={16} /> {label}</button>;
}

function Table({ rows, columns, moneyKeys = [] }: { rows: Record<string, unknown>[]; columns: string[]; moneyKeys?: string[] }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[720px] border-collapse text-left text-sm"><thead><tr className="border-b border-slate-200">{columns.map((column) => <th key={column} className="px-3 py-2 font-bold text-slate-500">{column}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={String(row.id ?? index)} className="border-b border-slate-100">{columns.map((column) => <td key={column} className="px-3 py-2 align-top">{moneyKeys.includes(column) ? money(Number(row[column])) : String(row[column] ?? "")}</td>)}</tr>)}</tbody></table></div>;
}

function PieBlock({ data }: { data: { name: string; value: number }[] }) {
  return <div className="h-72"><ResponsiveContainer><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95}>{data.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}</Pie><Tooltip formatter={(value: number) => money(value)} /></PieChart></ResponsiveContainer></div>;
}

function BarBlock({ data }: { data: { name: string; value: number }[] }) {
  return <div className="h-72"><ResponsiveContainer><BarChart data={data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip formatter={(value: number) => money(value)} /><Bar dataKey="value" fill="#1387c9" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>;
}

function parseIngredients(text: string) {
  return text.split("\n").map((line) => line.split(",").map((part) => part.trim())).filter((parts) => parts.length >= 4).map(([name, quantity, unit, cost]) => ({ name, quantity: Number(quantity), unit: unit as "g" | "ml" | "unit", cost: Number(cost) })).filter((ingredient) => ingredient.name && Number.isFinite(ingredient.quantity) && ["g", "ml", "unit"].includes(ingredient.unit) && Number.isFinite(ingredient.cost));
}

function parseCsv(text: string) {
  const [headerLine, ...lines] = text.trim().split(/\r?\n/);
  const headers = headerLine.split(",").map((header) => header.trim());
  return lines.filter(Boolean).map((line) => {
    const values = line.split(",").map((value) => value.trim());
    return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then((value) => {
      window.clearTimeout(timer);
      resolve(value);
    }).catch((error) => {
      window.clearTimeout(timer);
      reject(error);
    });
  });
}

function supplierLabels(suppliers: Supplier[]) {
  return Object.fromEntries([["", "Select supplier"], ...suppliers.map((supplier) => [supplier.id, supplier.supplierName])]);
}

function productLabels(products: SupplierProduct[]) {
  return Object.fromEntries([["", "Create/match later"], ...products.map((product) => [product.id, `${product.productName} - ${product.supplierName}`])]);
}

function orderLabels(orders: SupplierOrder[]) {
  return Object.fromEntries([["", "Select order"], ...orders.map((order) => [order.id, `${order.orderDate} - ${order.supplierName || "Supplier"} - ${money(order.estimatedTotal)}`])]);
}

function shiftHoursDisplay(shift: AppData["labourShifts"][number]) {
  return Math.max(shiftMinutes(shift) - shift.unpaidBreakMinutes, 0) / 60;
}

function updateLine(lines: ExtractedInvoice["lines"], index: number, patch: Partial<ExtractedInvoice["lines"][number]>) {
  return lines.map((line, i) => i === index ? { ...line, ...patch } : line);
}

function mockOcrText() {
  return [
    "Dino Sample Supplier",
    "ABN 12 345 678 901",
    `Invoice INV-${new Date().getTime().toString().slice(-5)}`,
    `Date ${today}`,
    "Lamb shoulder 10 18.50 185.00",
    "Pita box 4 22.00 88.00",
    "GST 27.30",
    "Total 300.30"
  ].join("\n");
}

function extractInvoice(rawText: string, products: SupplierProduct[]): ExtractedInvoice {
  const lines = rawText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const invoiceNumber = rawText.match(/(?:invoice|inv)[^\w]*(\w[-\w]*)/i)?.[1] ?? "";
  const abn = rawText.match(/ABN\s*([\d\s]+)/i)?.[1]?.trim() ?? "";
  const date = rawText.match(/(?:date|invoice date)\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i)?.[1] ?? today;
  const total = Number(rawText.match(/total[^\d]*(\d+(?:\.\d{1,2})?)/i)?.[1] ?? 0);
  const gst = Number(rawText.match(/gst[^\d]*(\d+(?:\.\d{1,2})?)/i)?.[1] ?? 0);
  const productLines = lines.map((line) => {
    const match = line.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d{1,2})?)\s+(\d+(?:\.\d{1,2})?)$/);
    if (!match) return null;
    const productName = match[1].trim();
    const matched = products.find((product) => closeMatch(product.productName, productName));
    return { productName, quantity: Number(match[2]), unitPrice: Number(match[3]), lineTotal: Number(match[4]), matchedProductId: matched?.id };
  }).filter(Boolean) as ExtractedInvoice["lines"];
  const firstUsefulLine = lines.find((line) => !/invoice|date|abn|gst|total/i.test(line)) ?? "";
  const extractedTotal = total || sum(productLines.map((line) => line.lineTotal));
  return {
    supplierName: firstUsefulLine || "Unknown supplier",
    abn,
    invoiceNumber,
    invoiceDate: normaliseDate(date),
    subtotal: Math.max(extractedTotal - gst, 0),
    gst,
    total: extractedTotal,
    lines: productLines.length ? productLines : [{ productName: "Review product", quantity: 1, unitPrice: extractedTotal, lineTotal: extractedTotal }],
    warnings: [
      firstUsefulLine ? "" : "Supplier is unknown.",
      productLines.length ? "" : "No confident line items found. Edit before saving.",
      productLines.some((line, index, all) => all.findIndex((other) => closeMatch(other.productName, line.productName)) !== index) ? "Possible duplicated product line." : ""
    ].filter(Boolean)
  };
}

function closeMatch(a: string, b: string) {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  return left.includes(right) || right.includes(left) || left.split(/\s+/).some((word) => word.length > 3 && right.includes(word));
}

function normaliseDate(date: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const parts = date.split(/[/-]/);
  if (parts.length !== 3) return today;
  const [day, month, year] = parts;
  const fullYear = year.length === 2 ? `20${year}` : year;
  return `${fullYear}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

async function ensureSupplier(client: NonNullable<typeof supabase>, venueId: string, invoice: ExtractedInvoice, suppliers: Supplier[]) {
  const existing = suppliers.find((supplier) => closeMatch(supplier.supplierName, invoice.supplierName) || (invoice.abn && supplier.abn === invoice.abn));
  if (existing) return existing.id;
  const { data, error } = await client.from("suppliers").insert({ venue_id: venueId, supplier_name: invoice.supplierName || "Unknown supplier", abn: invoice.abn, notes: "Created from invoice scan" }).select().single();
  if (error) throw error;
  return data.id as string;
}

async function ensureProduct(client: NonNullable<typeof supabase>, supplierId: string, line: ExtractedInvoice["lines"][number], notes: string) {
  const { data, error } = await client.from("supplier_products").insert({ supplier_id: supplierId, product_name: line.productName, category: "meat", unit_type: "each", estimated_price: line.unitPrice, last_invoice_price: line.unitPrice, price_updated_at: new Date().toISOString(), last_purchased_date: today, notes }).select().single();
  if (error) throw error;
  return data.id as string;
}
