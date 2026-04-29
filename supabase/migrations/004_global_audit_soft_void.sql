create extension if not exists "pgcrypto";

-- Global audit trail for financial truth. Records are never deleted from the UI;
-- edits and voids are written here with before/after JSON for accountability.
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.venues(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('created', 'edited', 'voided')),
  entity_type text not null,
  entity_id uuid not null,
  old_values jsonb,
  new_values jsonb,
  reason text not null default '',
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_org_created_idx on public.audit_logs (organisation_id, created_at desc);
create index if not exists audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

alter table public.audit_logs enable row level security;

create policy "managers read audit logs" on public.audit_logs
for select to authenticated using (public.is_manager_or_owner() and organisation_id = public.current_user_venue_id());

create policy "managers insert audit logs" on public.audit_logs
for insert to authenticated with check (public.is_manager_or_owner());

-- Broaden role support for future permission screens while preserving existing roles.
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'users_role_check') then
    alter table public.users drop constraint users_role_check;
  end if;

  alter table public.users add constraint users_role_check
  check (role in ('owner', 'business_partner', 'general_manager', 'kitchen_manager', 'floor_manager', 'manager', 'staff'));
end $$;

alter table public.users add column if not exists permissions jsonb not null default '{}'::jsonb;

create or replace function public.is_manager_or_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('owner', 'business_partner', 'general_manager', 'kitchen_manager', 'floor_manager', 'manager'), false)
$$;

-- Helper block: add shared soft-void/edit columns to a table if it exists.
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'revenue_entries',
    'supplier_order_line_items',
    'supplier_products',
    'waste_entries',
    'budgets',
    'recipes',
    'recipe_ingredients',
    'manager_logs',
    'checklists',
    'checklist_tasks',
    'invoice_images',
    'accounting_bills',
    'pos_sales_items',
    'rostered_shifts'
  ]
  loop
    if exists (select 1 from information_schema.tables t where t.table_schema = 'public' and t.table_name = tbl) then
      execute format('alter table public.%I add column if not exists status text not null default ''active''', tbl);
      execute format('alter table public.%I add column if not exists void_reason text not null default ''''', tbl);
      execute format('alter table public.%I add column if not exists voided_at timestamptz', tbl);
      execute format('alter table public.%I add column if not exists voided_by uuid references auth.users(id) on delete set null', tbl);
      execute format('alter table public.%I add column if not exists edited_at timestamptz', tbl);
      execute format('alter table public.%I add column if not exists edited_by uuid references auth.users(id) on delete set null', tbl);
    end if;
  end loop;
end $$;

-- Suppliers already have active/archive semantics; add edit/void metadata without
-- replacing active so existing supplier screens continue to work.
alter table public.suppliers add column if not exists status text not null default 'active';
alter table public.suppliers add column if not exists void_reason text not null default '';
alter table public.suppliers add column if not exists voided_at timestamptz;
alter table public.suppliers add column if not exists voided_by uuid references auth.users(id) on delete set null;
alter table public.suppliers add column if not exists edited_at timestamptz;
alter table public.suppliers add column if not exists edited_by uuid references auth.users(id) on delete set null;

-- Supplier orders already use status for order lifecycle. Keep it, but attach
-- audit metadata and treat status='voided' as the soft delete state.
alter table public.supplier_orders add column if not exists void_reason text not null default '';
alter table public.supplier_orders add column if not exists voided_at timestamptz;
alter table public.supplier_orders add column if not exists voided_by uuid references auth.users(id) on delete set null;
alter table public.supplier_orders add column if not exists edited_at timestamptz;
alter table public.supplier_orders add column if not exists edited_by uuid references auth.users(id) on delete set null;
alter table public.supplier_orders add column if not exists edit_reason text not null default '';

-- Revenue gets original/current fields so edits never hide the first entered number.
alter table public.revenue_entries add column if not exists original_amount numeric(12,2);
alter table public.revenue_entries add column if not exists current_amount numeric(12,2);
alter table public.revenue_entries add column if not exists edit_reason text not null default '';

update public.revenue_entries
set original_amount = coalesce(original_amount, amount),
    current_amount = coalesce(current_amount, amount),
    status = coalesce(status, 'active')
where original_amount is null or current_amount is null;

-- Labour already has soft-void fields from migration 002; add original/current
-- tracking for shift hours and cost.
alter table public.labour_shifts add column if not exists original_total_cost numeric(12,2);
alter table public.labour_shifts add column if not exists current_total_cost numeric(12,2);
alter table public.labour_shifts add column if not exists original_net_paid_minutes numeric(8,2);
alter table public.labour_shifts add column if not exists current_net_paid_minutes numeric(8,2);
alter table public.labour_shifts add column if not exists edit_reason text not null default '';

update public.labour_shifts
set original_total_cost = coalesce(original_total_cost, total_cost),
    current_total_cost = coalesce(current_total_cost, total_cost),
    original_net_paid_minutes = coalesce(original_net_paid_minutes, net_paid_minutes),
    current_net_paid_minutes = coalesce(current_net_paid_minutes, net_paid_minutes)
where original_total_cost is null or current_total_cost is null;

-- Recipe cost history gives ingredient cost changes a traceable timeline.
alter table public.recipe_ingredients add column if not exists previous_cost numeric(12,2);
alter table public.recipe_ingredients add column if not exists cost_updated_at timestamptz;

create table if not exists public.recipe_cost_history (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid references public.recipes(id) on delete cascade,
  ingredient_id uuid references public.recipe_ingredients(id) on delete set null,
  old_cost numeric(12,2) not null default 0,
  new_cost numeric(12,2) not null default 0,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users(id) on delete set null
);

alter table public.recipe_cost_history enable row level security;

create policy "members read recipe cost history" on public.recipe_cost_history
for select to authenticated using (
  exists (
    select 1 from public.recipes r
    where r.id = recipe_id and r.venue_id = public.current_user_venue_id()
  )
);

create policy "managers insert recipe cost history" on public.recipe_cost_history
for insert to authenticated with check (public.is_manager_or_owner());
