create extension if not exists "pgcrypto";

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  timezone text not null default 'Australia/Adelaide',
  labour_target_pct numeric(6,2) not null default 28,
  food_cost_target_pct numeric(6,2) not null default 31,
  weekly_revenue_target numeric(12,2) not null default 0,
  warning_threshold_pct numeric(6,2) not null default 5,
  block_threshold_pct numeric(6,2) not null default 10,
  created_at timestamptz not null default now()
);

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  venue_id uuid references public.venues(id) on delete set null,
  full_name text,
  role text not null default 'staff' check (role in ('owner', 'manager', 'staff')),
  created_at timestamptz not null default now()
);

create table public.revenue_entries (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  date date not null,
  amount numeric(12,2) not null check (amount >= 0),
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.supplier_orders (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  order_date date not null,
  supplier_name text not null,
  category text not null check (category in ('meat', 'pita', 'dairy', 'produce', 'packaging', 'drinks', 'cleaning')),
  amount numeric(12,2) not null check (amount >= 0),
  invoice_number text not null default '',
  notes text not null default '',
  approval_status text not null default 'APPROVED' check (approval_status in ('APPROVED', 'WARNING', 'BLOCKED')),
  approval_message text not null default '',
  owner_approved_by uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.labour_shifts (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  date date not null,
  staff_name text not null,
  role text not null,
  shift_start time not null,
  shift_end time not null,
  hourly_rate numeric(12,2) not null default 0,
  total_cost numeric(12,2) not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  week_start date not null,
  weekly_revenue_target numeric(12,2) not null default 0,
  labour_target_pct numeric(6,2) not null default 0,
  food_cost_target_pct numeric(6,2) not null default 0,
  rent numeric(12,2) not null default 0,
  utilities numeric(12,2) not null default 0,
  insurance numeric(12,2) not null default 0,
  marketing numeric(12,2) not null default 0,
  other_overheads numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  unique (venue_id, week_start)
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  dish_name text not null,
  selling_price numeric(12,2) not null check (selling_price >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  ingredient_name text not null,
  quantity numeric(12,3) not null default 0,
  unit text not null check (unit in ('g', 'ml', 'unit')),
  ingredient_cost numeric(12,2) not null default 0
);

create table public.waste_entries (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  date date not null,
  item_wasted text not null,
  category text not null check (category in ('meat', 'pita', 'dairy', 'produce', 'packaging', 'drinks', 'cleaning')),
  quantity text not null,
  estimated_cost numeric(12,2) not null default 0,
  reason text not null,
  staff_member text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.checklists (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  checklist_type text not null check (checklist_type in ('opening', 'closing', 'prep', 'cleaning', 'service')),
  service_date date not null default current_date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.checklist_tasks (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references public.checklists(id) on delete cascade,
  task_name text not null,
  assigned_role text not null,
  due_time time not null,
  completed boolean not null default false,
  photo_url text,
  manager_approved boolean not null default false,
  completed_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null
);

create table public.manager_logs (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  date date not null,
  issue_type text not null,
  note text not null,
  urgency text not null default 'medium' check (urgency in ('low', 'medium', 'high')),
  follow_up_required boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index revenue_entries_venue_date_idx on public.revenue_entries (venue_id, date);
create index supplier_orders_venue_date_idx on public.supplier_orders (venue_id, order_date);
create index labour_shifts_venue_date_idx on public.labour_shifts (venue_id, date);
create index waste_entries_venue_date_idx on public.waste_entries (venue_id, date);

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.users where id = auth.uid()
$$;

create or replace function public.current_user_venue_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select venue_id from public.users where id = auth.uid()
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'owner', false)
$$;

create or replace function public.is_manager_or_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('owner', 'manager'), false)
$$;

alter table public.venues enable row level security;
alter table public.users enable row level security;
alter table public.revenue_entries enable row level security;
alter table public.supplier_orders enable row level security;
alter table public.labour_shifts enable row level security;
alter table public.budgets enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.waste_entries enable row level security;
alter table public.checklists enable row level security;
alter table public.checklist_tasks enable row level security;
alter table public.manager_logs enable row level security;

create policy "users read own profile" on public.users for select to authenticated using (id = auth.uid() or venue_id = public.current_user_venue_id());
create policy "users insert own profile" on public.users for insert to authenticated with check (id = auth.uid());
create policy "owners manage users at venue" on public.users for update to authenticated using (public.is_owner() and venue_id = public.current_user_venue_id()) with check (public.is_owner());

create policy "authenticated users can create first venues" on public.venues for insert to authenticated with check (true);
create policy "venue members read venues" on public.venues for select to authenticated using (id = public.current_user_venue_id() or public.current_user_venue_id() is null);
create policy "owners update venue settings" on public.venues for update to authenticated using (public.is_owner() and id = public.current_user_venue_id()) with check (public.is_owner());

create policy "members read revenue" on public.revenue_entries for select to authenticated using (venue_id = public.current_user_venue_id());
create policy "managers manage revenue" on public.revenue_entries for all to authenticated using (public.is_manager_or_owner() and venue_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());

create policy "members read supplier orders" on public.supplier_orders for select to authenticated using (venue_id = public.current_user_venue_id());
create policy "managers insert supplier orders" on public.supplier_orders for insert to authenticated with check (public.is_manager_or_owner());
create policy "managers update supplier orders" on public.supplier_orders for update to authenticated using (public.is_manager_or_owner() and venue_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());

create policy "members read labour" on public.labour_shifts for select to authenticated using (venue_id = public.current_user_venue_id());
create policy "managers manage labour" on public.labour_shifts for all to authenticated using (public.is_manager_or_owner() and venue_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());

create policy "members read budgets" on public.budgets for select to authenticated using (venue_id = public.current_user_venue_id());
create policy "owners manage budgets" on public.budgets for all to authenticated using (public.is_owner() and venue_id = public.current_user_venue_id()) with check (public.is_owner());

create policy "members read recipes" on public.recipes for select to authenticated using (venue_id = public.current_user_venue_id());
create policy "managers manage recipes" on public.recipes for all to authenticated using (public.is_manager_or_owner() and venue_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
create policy "members read recipe ingredients" on public.recipe_ingredients for select to authenticated using (exists (select 1 from public.recipes r where r.id = recipe_id and r.venue_id = public.current_user_venue_id()));
create policy "managers manage recipe ingredients" on public.recipe_ingredients for all to authenticated using (public.is_manager_or_owner()) with check (public.is_manager_or_owner());

create policy "members read waste" on public.waste_entries for select to authenticated using (venue_id = public.current_user_venue_id());
create policy "managers manage waste" on public.waste_entries for all to authenticated using (public.is_manager_or_owner() and venue_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());

create policy "members read checklists" on public.checklists for select to authenticated using (venue_id = public.current_user_venue_id());
create policy "managers manage checklists" on public.checklists for all to authenticated using (public.is_manager_or_owner() and venue_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
create policy "members read checklist tasks" on public.checklist_tasks for select to authenticated using (exists (select 1 from public.checklists c where c.id = checklist_id and c.venue_id = public.current_user_venue_id()));
create policy "managers manage checklist tasks" on public.checklist_tasks for all to authenticated using (public.is_manager_or_owner()) with check (public.is_manager_or_owner());
create policy "staff complete checklist tasks" on public.checklist_tasks for update to authenticated using (public.current_user_role() = 'staff') with check (public.current_user_role() = 'staff');

create policy "members read manager logs" on public.manager_logs for select to authenticated using (venue_id = public.current_user_venue_id());
create policy "managers manage manager logs" on public.manager_logs for all to authenticated using (public.is_manager_or_owner() and venue_id = public.current_user_venue_id()) with check (public.is_manager_or_owner());
