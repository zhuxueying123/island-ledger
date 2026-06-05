-- Adds synced budgets and savings goals for the Analysis tab.
-- Run this in Supabase SQL Editor for an existing Island Ledger project.

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  scope text not null check (scope in ('total', 'category')),
  category_id uuid references public.categories(id) on delete cascade,
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint budgets_period_check check (period_end >= period_start),
  constraint budgets_scope_category_check check (
    (scope = 'total' and category_id is null) or
    (scope = 'category' and category_id is not null)
  )
);

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target_amount numeric(12, 2) not null default 0 check (target_amount >= 0),
  current_amount numeric(12, 2) not null default 0 check (current_amount >= 0),
  icon_key text not null default 'piggy-bank',
  color text not null default '#82d5bb',
  note text not null default '',
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_budgets_updated_at on public.budgets;
create trigger touch_budgets_updated_at
before update on public.budgets
for each row execute procedure public.touch_updated_at();

drop trigger if exists touch_savings_goals_updated_at on public.savings_goals;
create trigger touch_savings_goals_updated_at
before update on public.savings_goals
for each row execute procedure public.touch_updated_at();

create unique index if not exists budgets_user_total_period_idx
on public.budgets (user_id, period_start, period_end)
where scope = 'total';

create unique index if not exists budgets_user_category_period_idx
on public.budgets (user_id, period_start, period_end, category_id)
where scope = 'category';

alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;

drop policy if exists "budgets own or admin read" on public.budgets;
create policy "budgets own or admin read"
on public.budgets for select
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "budgets own insert" on public.budgets;
create policy "budgets own insert"
on public.budgets for insert
with check (user_id = auth.uid());

drop policy if exists "budgets own update" on public.budgets;
create policy "budgets own update"
on public.budgets for update
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "budgets own delete" on public.budgets;
create policy "budgets own delete"
on public.budgets for delete
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "savings goals own or admin read" on public.savings_goals;
create policy "savings goals own or admin read"
on public.savings_goals for select
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "savings goals own insert" on public.savings_goals;
create policy "savings goals own insert"
on public.savings_goals for insert
with check (user_id = auth.uid());

drop policy if exists "savings goals own update" on public.savings_goals;
create policy "savings goals own update"
on public.savings_goals for update
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "savings goals own delete" on public.savings_goals;
create policy "savings goals own delete"
on public.savings_goals for delete
using (user_id = auth.uid() or public.is_admin());
