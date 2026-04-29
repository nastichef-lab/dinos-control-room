create extension if not exists "pgcrypto";

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  supplier_name text not null,
  contact_name text not null default '',
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  abn text not null default '',
  payment_terms text not null default '',
  delivery_days text not null default '',
  account_number text not null default '',
  notes text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.supplier_products (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  product_name text not null,
  category text not null check (category in ('meat', 'pita', 'dairy', 'produce', 'packaging', 'drinks', 'cleaning')),
  unit_type text not null check (unit_type in ('kg', 'g', 'litre', 'ml', 'each', 'box', 'carton', 'bag')),
  pack_size text not null default '',
  estimated_price numeric(12,2) not null default 0,
  last_invoice_price numeric(12,2) not null default 0,
  price_updated_at timestamptz,
  last_purchased_date date,
  active boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.supplier_orders add column if not exists supplier_id uuid references public.suppliers(id) on delete set null;
alter table public.supplier_orders add column if not exists expected_delivery_date date;
alter table public.supplier_orders add column if not exists invoice_date date;
alter table public.supplier_orders add column if not exists invoice_received boolean not null default false;
alter table public.supplier_orders add column if not exists estimated_total numeric(12,2) not null default 0;
alter table public.supplier_orders add column if not exists final_invoice_total numeric(12,2) not null default 0;
alter table public.supplier_orders add column if not exists variance_amount numeric(12,2) not null default 0;
alter table public.supplier_orders add column if not exists variance_percentage numeric(8,2) not null default 0;
alter table public.supplier_orders add column if not exists status text not null default 'ordered';
alter table public.supplier_orders add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'supplier_orders_status_check'
  ) then
    alter table public.supplier_orders add constraint supplier_orders_status_check check (status in ('draft', 'ordered', 'delivered', 'invoiced', 'voided'));
  end if;
end $$;

update public.supplier_orders
set estimated_total = amount
where estimated_total = 0 and amount is not null;

create table if not exists public.supplier_order_line_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.supplier_orders(id) on delete cascade,
  supplier_product_id uuid references public.supplier_products(id) on delete set null,
  scanned_product_name text not null default '',
  quantity numeric(12,3) not null default 0,
  estimated_unit_price numeric(12,2) not null default 0,
  estimated_line_total numeric(12,2) not null default 0,
  final_unit_price numeric(12,2) not null default 0,
  final_line_total numeric(12,2) not null default 0,
  received_quantity numeric(12,3) not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invoice_images (
  id uuid primary key default gen_random_uuid(),
  supplier_order_id uuid references public.supplier_orders(id) on delete set null,
  image_url text not null,
  uploaded_by uuid references auth.users(id) on delete set null,
  uploaded_at timestamptz not null default now(),
  ocr_status text not null default 'pending' check (ocr_status in ('pending', 'processed', 'failed', 'needs_review')),
  raw_ocr_text text not null default '',
  extracted_json jsonb not null default '{}'::jsonb,
  notes text not null default ''
);

alter table public.labour_shifts add column if not exists status text not null default 'active';
alter table public.labour_shifts add column if not exists void_reason text not null default '';
alter table public.labour_shifts add column if not exists edited_at timestamptz;
alter table public.labour_shifts add column if not exists edited_by uuid references auth.users(id) on delete set null;
alter table public.labour_shifts add column if not exists voided_at timestamptz;
alter table public.labour_shifts add column if not exists voided_by uuid references auth.users(id) on delete set null;
alter table public.labour_shifts add column if not exists unpaid_break_minutes numeric(8,2) not null default 0;
alter table public.labour_shifts add column if not exists paid_break_minutes numeric(8,2) not null default 0;
alter table public.labour_shifts add column if not exists break_1_start time;
alter table public.labour_shifts add column if not exists break_1_end time;
alter table public.labour_shifts add column if not exists break_2_start time;
alter table public.labour_shifts add column if not exists break_2_end time;
alter table public.labour_shifts add column if not exists gross_shift_minutes numeric(8,2) not null default 0;
alter table public.labour_shifts add column if not exists net_paid_minutes numeric(8,2) not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'labour_shifts_status_check'
  ) then
    alter table public.labour_shifts add constraint labour_shifts_status_check check (status in ('active', 'edited', 'voided'));
  end if;
end $$;

create table if not exists public.labour_shift_audit_logs (
  id uuid primary key default gen_random_uuid(),
  labour_shift_id uuid not null references public.labour_shifts(id) on delete cascade,
  action text not null check (action in ('created', 'edited', 'voided')),
  old_values jsonb,
  new_values jsonb,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  reason text not null default ''
);

alter table public.suppliers enable row level security;
alter table public.supplier_products enable row level security;
alter table public.supplier_order_line_items enable row level security;
alter table public.invoice_images enable row level security;
alter table public.labour_shift_audit_logs enable row level security;

create policy "members read suppliers" on public.suppliers for select to authenticated using (venue_id = public.current_user_venue_id());
create policy "managers manage suppliers" on public.suppliers for all to authenticated using (public.is_manager_or_owner() and venue_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());

create policy "members read supplier products" on public.supplier_products for select to authenticated using (exists (select 1 from public.suppliers s where s.id = supplier_id and s.venue_id = public.current_user_venue_id()));
create policy "managers manage supplier products" on public.supplier_products for all to authenticated using (public.is_manager_or_owner()) with check (public.is_manager_or_owner());

create policy "members read supplier order lines" on public.supplier_order_line_items for select to authenticated using (exists (select 1 from public.supplier_orders o where o.id = order_id and o.venue_id = public.current_user_venue_id()));
create policy "managers manage supplier order lines" on public.supplier_order_line_items for all to authenticated using (public.is_manager_or_owner()) with check (public.is_manager_or_owner());

create policy "managers read invoice images" on public.invoice_images for select to authenticated using (public.is_manager_or_owner());
create policy "managers manage invoice images" on public.invoice_images for all to authenticated using (public.is_manager_or_owner()) with check (public.is_manager_or_owner());

create policy "managers read labour audit" on public.labour_shift_audit_logs for select to authenticated using (public.is_manager_or_owner());
create policy "managers insert labour audit" on public.labour_shift_audit_logs for insert to authenticated with check (public.is_manager_or_owner());

insert into storage.buckets (id, name, public)
values ('invoice-images', 'invoice-images', false)
on conflict (id) do nothing;

create policy "managers upload invoice images" on storage.objects for insert to authenticated
with check (bucket_id = 'invoice-images' and public.is_manager_or_owner());

create policy "managers view invoice images" on storage.objects for select to authenticated
using (bucket_id = 'invoice-images' and public.is_manager_or_owner());
