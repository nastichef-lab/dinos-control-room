# Dino's Control Room

Live MVP for a Greek fast-casual restaurant operations and profit-control system. The app uses Supabase for auth/database storage and keeps the dashboard focused on weekly profitability before month-end.

## Stack

- Next.js 14
- TypeScript
- Tailwind CSS
- Supabase Auth + PostgreSQL
- Recharts
- Zod validation

## Required Tools

- Node.js 20+
- npm
- Supabase project
- Vercel account for deployment

This development machine did not have Node/npm installed, so a temporary Node binary was downloaded to `/private/tmp/node-v20.18.1-darwin-arm64` for local verification.

## Install

```bash
npm install
```

## Environment Variables

Copy `.env.example` to `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-for-server-admin-tasks-only
OCR_PROVIDER=browser
OCR_API_KEY=optional-external-ocr-key
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
OOLIO_CLIENT_ID=
OOLIO_CLIENT_SECRET=
OOLIO_API_BASE_URL=
XERO_CLIENT_ID=
XERO_CLIENT_SECRET=
XERO_REDIRECT_URI=
MYOB_CLIENT_ID=
MYOB_CLIENT_SECRET=
MYOB_REDIRECT_URI=
DEPUTY_CLIENT_ID=
DEPUTY_CLIENT_SECRET=
DEPUTY_REDIRECT_URI=
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
```

Do not expose `SUPABASE_SERVICE_ROLE_KEY` in browser code. It is included for future server-side admin tasks only.

## Supabase Setup

1. Create a Supabase project.
2. Open SQL Editor.
3. Run `supabase/migrations/001_initial_schema.sql`.
4. Run `supabase/migrations/002_supplier_invoice_labour_upgrade.sql`.
5. Run `supabase/migrations/003_integration_architecture.sql`.
6. Run `supabase/migrations/004_global_audit_soft_void.sql`.
7. Optional: run `supabase/seed/seed.sql` for Dino's recipe and budget examples.
7. Enable Email Auth / magic links in Supabase Auth.
8. Add your local URL and Vercel URL to Supabase Auth redirect URLs.

First run:

1. Start the app.
2. Sign in with magic link.
3. Go to `Settings`.
4. Save venue settings. This creates/updates the venue and attaches your signed-in user as `owner`.

Roles:

- `owner`: full access, settings, budgets, operations, voiding, and audit logs.
- `business_partner`: full operational access.
- `general_manager` / `manager`: edit operational data, with limited voiding.
- `kitchen_manager`: supplier and waste editing with audit visibility.
- `floor_manager`: labour and checklist editing with audit visibility.
- `staff`: can complete checklist tasks only.

## Run Locally

```bash
npm run dev
```

Open `http://localhost:3000`.

Without Supabase env vars the app opens in read-only empty-state mode. It no longer uses fake dashboard data.

## Core Features

- Supabase Auth magic-link sign-in.
- Role-aware UI permissions.
- Live Supabase queries for venues, revenue, supplier orders, labour, budgets, recipes, waste, checklists, and manager logs.
- Zod validation for forms.
- Empty states when the database has no rows.
- Dashboard calculations for revenue, food cost, labour cost, budget remaining, waste, projected profit, and break-even.
- Supplier order approval logic: `APPROVED`, `WARNING`, or `BLOCKED`.
- Supplier management with profiles, search, archive, total spend, recent orders, and linked products.
- Supplier products with estimated price, last invoice price, variance, last purchased date, and archive.
- Supplier orders with estimated ordering, invoice reconciliation, variance, status, line items, and voided exclusion from spend.
- Mobile invoice scanning with camera/photo upload, Supabase Storage upload, Tesseract browser OCR, mock fallback, and mandatory manager review before save.
- Labour edit/void workflow with unpaid breaks, double-shift support, paid hours, void reasons, and audit trail.
- Universal audit log for created, edited, and voided financial records.
- Revenue, supplier orders, labour, and waste support edit, void, status badges, void reasons, and show/hide voided records.
- Dashboard calculations exclude voided records and show weekly voided revenue, supplier spend, labour cost, and waste totals.
- Integration architecture for future POS, accounting, rostering, supplier email, invoice inbox, CSV, API, and webhook providers.
- CSV import for revenue, supplier orders, and labour shifts.
- Owner settings for targets, overheads, and alert thresholds.

## Integration Architecture

The app now has a provider-neutral integration layer. Real provider credentials are optional; without them, integrations show `disconnected` and “Coming soon — connection framework ready.”

Core tables:

- `integrations`
- `integration_connections`
- `integration_sync_logs`
- `external_mappings`
- `pos_sales_items`
- `pos_payment_summaries`
- `pos_voids_refunds`
- `accounting_contacts`
- `accounting_bills`
- `accounting_bill_line_items`
- `external_staff`
- `rostered_shifts`
- `timesheet_imports`
- `email_order_logs`
- `invoice_imports`
- `import_templates`
- `csv_import_jobs`

Adapter folders:

- POS: `lib/integrations/pos`
- Accounting: `lib/integrations/accounting`
- Rostering: `lib/integrations/rostering`
- Shared integration types and registry: `lib/integrations/core`

API route skeletons:

- `POST /api/integrations/connect`
- `POST /api/integrations/disconnect`
- `POST /api/integrations/sync`
- `POST /api/integrations/test-connection`
- `POST /api/integrations/webhook/[provider]`
- `POST /api/imports/csv`
- `POST /api/invoices/process`
- `POST /api/supplier-orders/generate-email`

All external data should go through review-before-save. This applies to invoice scans, accounting bills, POS imports, Deputy timesheets, CSV imports, and supplier products.

### Add A New POS Provider

1. Create an adapter in `lib/integrations/pos`.
2. Extend `BasePosAdapter`.
3. Implement `fetchSalesByDateRange`, `fetchDailyRevenue`, `fetchPaymentBreakdown`, `fetchProductSales`, `fetchRefunds`, `fetchVoids`, and `testConnection`.
4. Map external rows into `revenue_entries`, `pos_sales_items`, `pos_payment_summaries`, and `pos_voids_refunds`.
5. Log every sync to `integration_sync_logs`.
6. Present imported data for review before saving or overwriting.

### Add A New Accounting Provider

1. Create an adapter in `lib/integrations/accounting`.
2. Extend `BaseAccountingAdapter`.
3. Implement bills, contacts, chart of accounts, and bill push methods.
4. Import bills into `accounting_bills` and `accounting_bill_line_items`.
5. Match bills to supplier orders by supplier, invoice number, date, and total.
6. Never auto-create suppliers without manager review.

### Add A New Rostering Provider

1. Create an adapter in `lib/integrations/rostering`.
2. Extend `BaseRosteringAdapter`.
3. Implement employees, scheduled shifts, timesheets, and leave.
4. Put schedules in `rostered_shifts` and actuals in `timesheet_imports`.
5. Create/update `labour_shifts` only after approval, and never overwrite manually edited shifts silently.

## CSV Templates

Revenue:

```csv
date,amount,notes
2026-04-29,5200,Wednesday dinner
```

Supplier orders:

```csv
date,supplier_name,category,amount,invoice_number,notes
2026-04-29,Aegean Meats,meat,1200,INV-1001,Weekly lamb
```

Labour shifts:

```csv
date,staff_name,role,shift_start,shift_end,hourly_rate
2026-04-29,Maria,manager,10:00,18:00,34
```

## Transparent Formulas

Formula comments live in `lib/calculations.ts`.

- Weekly revenue = sum of non-voided revenue entries from current ISO week.
- Monthly revenue = sum of revenue entries from current calendar month.
- Supplier spend = estimated total until invoice is received, then final invoice total; voided orders are excluded.
- Food cost % = current-week supplier spend / current-week revenue.
- Labour cost = net paid hours x hourly rate, where net paid hours exclude unpaid breaks; voided shifts are excluded.
- Labour cost % = current-week labour cost / current-week revenue.
- Food budget remaining = weekly revenue target x food target % - supplier spend.
- Labour budget remaining = weekly revenue target x labour target % - labour spend.
- Projected weekly profit = max(current weekly revenue, target revenue) - supplier spend - labour spend - waste - overheads.
- Break-even = fixed overheads / margin after target food and labour percentages.

## Audit And Soft Void Rules

Important operational data should not be permanently deleted from the UI. Voiding sets a record to `voided`, stores a required reason, and removes it from calculations while keeping the row available for review.

Audit data is stored in `audit_logs`:

- `created`: saved from app forms where supported.
- `edited`: stores old and new values.
- `voided`: stores the original row, the voided row, who voided it, and why.

Current fully interactive edit/void screens:

- Revenue
- Supplier Orders
- Labour
- Waste

The migration also adds audit/void metadata to the remaining major tables so future screens can use the same pattern without destructive deletes.

## Deploy To Vercel

1. Push the project to GitHub.
2. Import the repo in Vercel.
3. Add the same environment variables in Vercel Project Settings.
4. Deploy.
5. In Supabase Auth settings, add:
   - `https://your-vercel-app.vercel.app`
   - your custom domain if used

## Connect A Custom Domain

1. In Vercel, open Project Settings > Domains.
2. Add your domain, for example `control.dinosrestaurant.com`.
3. Follow Vercel's DNS instructions.
4. Add the custom domain to Supabase Auth redirect URLs.

## Remaining Production Work

- Add server-side route handlers that use `SUPABASE_SERVICE_ROLE_KEY` for admin-only provisioning.
- Add stricter staff assignment checks once real staff profiles are available.
- Add external OCR integration if browser OCR is not accurate enough. Keep API keys in `OCR_API_KEY`.
- Add proper CSV escaping support for quoted commas.
- Add PDF/CSV report export.
