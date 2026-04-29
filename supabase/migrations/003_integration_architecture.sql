create extension if not exists "pgcrypto";

create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  provider_name text not null,
  provider_type text not null check (provider_type in ('pos', 'accounting', 'rostering', 'supplier', 'email', 'csv', 'other')),
  status text not null default 'disconnected' check (status in ('disconnected', 'connected', 'error', 'paused')),
  auth_type text not null check (auth_type in ('oauth', 'api_key', 'email_forwarding', 'csv_upload', 'manual')),
  display_name text not null,
  connected_at timestamptz,
  last_sync_at timestamptz,
  last_error text,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, provider_name)
);

create table if not exists public.integration_connections (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid not null references public.integrations(id) on delete cascade,
  organisation_id uuid not null references public.venues(id) on delete cascade,
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  api_key text,
  external_account_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.integration_sync_logs (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid references public.integrations(id) on delete set null,
  organisation_id uuid not null references public.venues(id) on delete cascade,
  sync_type text not null,
  status text not null check (status in ('success', 'failed', 'partial')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  records_imported integer not null default 0,
  records_updated integer not null default 0,
  records_failed integer not null default 0,
  error_message text,
  raw_response jsonb
);

create table if not exists public.external_mappings (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  integration_id uuid references public.integrations(id) on delete cascade,
  external_entity_type text not null,
  external_entity_id text not null,
  internal_entity_type text not null,
  internal_entity_id uuid not null,
  confidence numeric(5,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, integration_id, external_entity_type, external_entity_id)
);

create table if not exists public.pos_sales_items (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  integration_id uuid references public.integrations(id) on delete set null,
  venue_id uuid references public.venues(id) on delete cascade,
  sale_date date not null,
  item_name text not null,
  quantity_sold numeric(12,3) not null default 0,
  gross_sales numeric(12,2) not null default 0,
  net_sales numeric(12,2) not null default 0,
  tax_amount numeric(12,2) not null default 0,
  discount_amount numeric(12,2) not null default 0,
  external_item_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.pos_payment_summaries (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  integration_id uuid references public.integrations(id) on delete set null,
  venue_id uuid references public.venues(id) on delete cascade,
  date date not null,
  cash_total numeric(12,2) not null default 0,
  card_total numeric(12,2) not null default 0,
  online_total numeric(12,2) not null default 0,
  delivery_total numeric(12,2) not null default 0,
  other_total numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.pos_voids_refunds (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  integration_id uuid references public.integrations(id) on delete set null,
  venue_id uuid references public.venues(id) on delete cascade,
  date date not null,
  type text not null check (type in ('void', 'refund', 'discount')),
  amount numeric(12,2) not null default 0,
  reason text not null default '',
  staff_name text not null default '',
  external_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.accounting_contacts (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  integration_id uuid references public.integrations(id) on delete set null,
  external_contact_id text not null,
  name text not null,
  email text not null default '',
  phone text not null default '',
  tax_number text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.accounting_bills (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  integration_id uuid references public.integrations(id) on delete set null,
  supplier_id uuid references public.suppliers(id) on delete set null,
  external_bill_id text,
  bill_number text not null,
  bill_date date,
  due_date date,
  status text not null default '',
  subtotal numeric(12,2) not null default 0,
  tax_total numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  currency text not null default 'AUD',
  created_at timestamptz not null default now()
);

create table if not exists public.accounting_bill_line_items (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  accounting_bill_id uuid not null references public.accounting_bills(id) on delete cascade,
  description text not null,
  quantity numeric(12,3) not null default 0,
  unit_price numeric(12,2) not null default 0,
  tax_amount numeric(12,2) not null default 0,
  line_total numeric(12,2) not null default 0,
  account_code text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.external_staff (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  integration_id uuid references public.integrations(id) on delete set null,
  external_staff_id text not null,
  name text not null,
  email text not null default '',
  role text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.rostered_shifts (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  integration_id uuid references public.integrations(id) on delete set null,
  venue_id uuid references public.venues(id) on delete cascade,
  external_shift_id text,
  staff_name text not null,
  role text not null default '',
  shift_start timestamptz not null,
  shift_end timestamptz not null,
  unpaid_break_minutes numeric(8,2) not null default 0,
  estimated_cost numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.timesheet_imports (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  integration_id uuid references public.integrations(id) on delete set null,
  venue_id uuid references public.venues(id) on delete cascade,
  external_timesheet_id text,
  staff_name text not null,
  shift_start timestamptz not null,
  shift_end timestamptz not null,
  unpaid_break_minutes numeric(8,2) not null default 0,
  hourly_rate numeric(12,2) not null default 0,
  actual_cost numeric(12,2) not null default 0,
  status text not null default 'needs_review',
  created_at timestamptz not null default now()
);

create table if not exists public.email_order_logs (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  supplier_order_id uuid references public.supplier_orders(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  recipient_email text not null default '',
  subject text not null,
  body text not null,
  status text not null default 'draft' check (status in ('draft', 'copied', 'sent', 'failed')),
  created_at timestamptz not null default now()
);

create table if not exists public.invoice_imports (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  source text not null check (source in ('upload', 'email_forward', 'gmail', 'outlook')),
  supplier_id uuid references public.suppliers(id) on delete set null,
  filename text not null,
  file_url text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'processed', 'failed', 'needs_review')),
  raw_ocr_text text not null default '',
  extracted_json jsonb not null default '{}'::jsonb,
  error_message text,
  created_at timestamptz not null default now()
);

create table if not exists public.import_templates (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid references public.venues(id) on delete cascade,
  import_type text not null,
  template_name text not null,
  required_columns jsonb not null default '[]'::jsonb,
  optional_columns jsonb not null default '[]'::jsonb,
  example_csv_url text
);

create table if not exists public.csv_import_jobs (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  import_type text not null,
  uploaded_by uuid references auth.users(id) on delete set null,
  file_url text,
  status text not null default 'uploaded' check (status in ('uploaded', 'mapped', 'imported', 'failed')),
  column_mapping jsonb not null default '{}'::jsonb,
  rows_total integer not null default 0,
  rows_success integer not null default 0,
  rows_failed integer not null default 0,
  error_report jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.integrations enable row level security;
alter table public.integration_connections enable row level security;
alter table public.integration_sync_logs enable row level security;
alter table public.external_mappings enable row level security;
alter table public.pos_sales_items enable row level security;
alter table public.pos_payment_summaries enable row level security;
alter table public.pos_voids_refunds enable row level security;
alter table public.accounting_contacts enable row level security;
alter table public.accounting_bills enable row level security;
alter table public.accounting_bill_line_items enable row level security;
alter table public.external_staff enable row level security;
alter table public.rostered_shifts enable row level security;
alter table public.timesheet_imports enable row level security;
alter table public.email_order_logs enable row level security;
alter table public.invoice_imports enable row level security;
alter table public.import_templates enable row level security;
alter table public.csv_import_jobs enable row level security;

create policy "members read integrations" on public.integrations for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "owners manage integrations" on public.integrations for all to authenticated using (public.is_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_owner());
create policy "owners manage integration connections" on public.integration_connections for all to authenticated using (public.is_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_owner());
create policy "members read integration logs" on public.integration_sync_logs for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers insert integration logs" on public.integration_sync_logs for insert to authenticated with check (public.is_manager_or_owner());
create policy "members read external mappings" on public.external_mappings for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage external mappings" on public.external_mappings for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());

create policy "members read pos sales" on public.pos_sales_items for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage pos sales" on public.pos_sales_items for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
create policy "members read pos payments" on public.pos_payment_summaries for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage pos payments" on public.pos_payment_summaries for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
create policy "members read pos voids refunds" on public.pos_voids_refunds for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage pos voids refunds" on public.pos_voids_refunds for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());

create policy "members read accounting contacts" on public.accounting_contacts for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage accounting contacts" on public.accounting_contacts for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
create policy "members read accounting bills" on public.accounting_bills for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage accounting bills" on public.accounting_bills for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
create policy "members read accounting bill lines" on public.accounting_bill_line_items for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage accounting bill lines" on public.accounting_bill_line_items for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());

create policy "members read external staff" on public.external_staff for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage external staff" on public.external_staff for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
create policy "members read rostered shifts" on public.rostered_shifts for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage rostered shifts" on public.rostered_shifts for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
create policy "members read timesheet imports" on public.timesheet_imports for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage timesheet imports" on public.timesheet_imports for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());

create policy "members read email order logs" on public.email_order_logs for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage email order logs" on public.email_order_logs for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
create policy "members read invoice imports" on public.invoice_imports for select to authenticated using (organisation_id = public.current_user_venue_id());
create policy "managers manage invoice imports" on public.invoice_imports for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
create policy "members read import templates" on public.import_templates for select to authenticated using (organisation_id is null or organisation_id = public.current_user_venue_id());
create policy "managers manage import jobs" on public.csv_import_jobs for all to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());

insert into public.import_templates (import_type, template_name, required_columns, optional_columns)
values
('pos_daily_sales', 'POS daily sales', '["date","amount"]', '["notes","venue"]'),
('pos_product_sales', 'POS product sales', '["sale_date","item_name","quantity_sold","gross_sales","net_sales"]', '["tax_amount","discount_amount","external_item_id"]'),
('supplier_orders', 'Supplier orders', '["date","supplier_name","amount"]', '["invoice_number","notes"]'),
('supplier_products', 'Supplier products', '["supplier_name","product_name","category","unit_type","estimated_price"]', '["pack_size","notes"]'),
('invoices', 'Invoices', '["supplier_name","invoice_number","invoice_date","total"]', '["abn","gst","subtotal"]'),
('labour_shifts', 'Labour shifts', '["date","staff_name","role","shift_start","shift_end","hourly_rate"]', '["unpaid_break_minutes"]'),
('rostered_shifts', 'Rostered shifts', '["staff_name","shift_start","shift_end"]', '["role","unpaid_break_minutes","estimated_cost"]'),
('timesheets', 'Timesheets', '["staff_name","shift_start","shift_end","hourly_rate"]', '["unpaid_break_minutes","actual_cost"]'),
('accounting_bills', 'Accounting bills', '["bill_number","bill_date","supplier_name","total"]', '["due_date","tax_total","currency"]')
on conflict do nothing;
