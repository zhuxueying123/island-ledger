-- Island Ledger Supabase schema
-- Run this file in Supabase SQL Editor after creating the project.
-- Chinese category names use PostgreSQL Unicode escapes to avoid editor encoding issues.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  icon_key text not null default 'tag',
  color text not null default '#82d5bb',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  constraint categories_owner_check check (
    (is_default = true and user_id is null) or
    (is_default = false and user_id is not null)
  )
);

create table if not exists public.category_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  icon_key text not null default 'tag',
  color text not null default '#82d5bb',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  constraint category_tags_owner_check check (
    (is_default = true and user_id is null) or
    (is_default = false and user_id is not null)
  )
);

create table if not exists public.ledger_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('expense', 'income')),
  category_id uuid references public.categories(id) on delete restrict,
  category_tag_id uuid references public.category_tags(id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.savings_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('fixed', 'liquid')),
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'display_name', split_part(coalesce(new.email, ''), '@', 1)),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.prevent_non_admin_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role is distinct from new.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only admins can change user roles';
  end if;
  return new;
end;
$$;

drop trigger if exists touch_ledger_records_updated_at on public.ledger_records;
create trigger touch_ledger_records_updated_at
before update on public.ledger_records
for each row execute procedure public.touch_updated_at();

drop trigger if exists touch_savings_accounts_updated_at on public.savings_accounts;
create trigger touch_savings_accounts_updated_at
before update on public.savings_accounts
for each row execute procedure public.touch_updated_at();

drop trigger if exists touch_budgets_updated_at on public.budgets;
create trigger touch_budgets_updated_at
before update on public.budgets
for each row execute procedure public.touch_updated_at();

drop trigger if exists touch_savings_goals_updated_at on public.savings_goals;
create trigger touch_savings_goals_updated_at
before update on public.savings_goals
for each row execute procedure public.touch_updated_at();

drop trigger if exists prevent_non_admin_role_change on public.profiles;
create trigger prevent_non_admin_role_change
before update on public.profiles
for each row execute procedure public.prevent_non_admin_role_change();

create unique index if not exists categories_default_name_idx
on public.categories (name)
where is_default = true;

create unique index if not exists categories_user_name_idx
on public.categories (user_id, name)
where is_default = false;

create unique index if not exists category_tags_default_name_idx
on public.category_tags (category_id, name)
where is_default = true;

create unique index if not exists category_tags_user_name_idx
on public.category_tags (user_id, category_id, name)
where is_default = false;

create unique index if not exists budgets_user_total_period_idx
on public.budgets (user_id, period_start, period_end)
where scope = 'total';

create unique index if not exists budgets_user_category_period_idx
on public.budgets (user_id, period_start, period_end, category_id)
where scope = 'category';

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.category_tags enable row level security;
alter table public.ledger_records enable row level security;
alter table public.savings_accounts enable row level security;
alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;

drop policy if exists "profiles self or admin read" on public.profiles;
create policy "profiles self or admin read"
on public.profiles for select
using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles self insert" on public.profiles;
create policy "profiles self insert"
on public.profiles for insert
with check (id = auth.uid());

drop policy if exists "profiles self update display name" on public.profiles;
create policy "profiles self update display name"
on public.profiles for update
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

drop policy if exists "categories read defaults own admin" on public.categories;
create policy "categories read defaults own admin"
on public.categories for select
using (is_default = true or user_id = auth.uid() or public.is_admin());

drop policy if exists "categories own insert" on public.categories;
create policy "categories own insert"
on public.categories for insert
with check (user_id = auth.uid() and is_default = false);

drop policy if exists "categories own update" on public.categories;
create policy "categories own update"
on public.categories for update
using (user_id = auth.uid())
with check (user_id = auth.uid() and is_default = false);

drop policy if exists "categories own delete" on public.categories;
create policy "categories own delete"
on public.categories for delete
using (user_id = auth.uid() and is_default = false);

drop policy if exists "category tags read defaults own admin" on public.category_tags;
create policy "category tags read defaults own admin"
on public.category_tags for select
using (is_default = true or user_id = auth.uid() or public.is_admin());

drop policy if exists "category tags own insert" on public.category_tags;
create policy "category tags own insert"
on public.category_tags for insert
with check (
  user_id = auth.uid()
  and is_default = false
  and exists (
    select 1 from public.categories
    where categories.id = category_tags.category_id
      and (categories.is_default = true or categories.user_id = auth.uid())
  )
);

drop policy if exists "category tags own update" on public.category_tags;
create policy "category tags own update"
on public.category_tags for update
using (user_id = auth.uid())
with check (
  user_id = auth.uid()
  and is_default = false
  and exists (
    select 1 from public.categories
    where categories.id = category_tags.category_id
      and (categories.is_default = true or categories.user_id = auth.uid())
  )
);

drop policy if exists "category tags own delete" on public.category_tags;
create policy "category tags own delete"
on public.category_tags for delete
using (user_id = auth.uid() and is_default = false);

drop policy if exists "ledger own or admin read" on public.ledger_records;
create policy "ledger own or admin read"
on public.ledger_records for select
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "ledger own insert" on public.ledger_records;
create policy "ledger own insert"
on public.ledger_records for insert
with check (user_id = auth.uid());

drop policy if exists "ledger own update" on public.ledger_records;
create policy "ledger own update"
on public.ledger_records for update
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "ledger own delete" on public.ledger_records;
create policy "ledger own delete"
on public.ledger_records for delete
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "savings own or admin read" on public.savings_accounts;
create policy "savings own or admin read"
on public.savings_accounts for select
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "savings own insert" on public.savings_accounts;
create policy "savings own insert"
on public.savings_accounts for insert
with check (user_id = auth.uid());

drop policy if exists "savings own update" on public.savings_accounts;
create policy "savings own update"
on public.savings_accounts for update
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "savings own delete" on public.savings_accounts;
create policy "savings own delete"
on public.savings_accounts for delete
using (user_id = auth.uid() or public.is_admin());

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

insert into public.categories (name, icon_key, color, is_default)
values
  (U&'\9910\996E', 'utensils', '#f7cd67', true),
  (U&'\996E\6599', 'coffee', '#82d5bb', true),
  (U&'\4EA4\901A', 'bus', '#8ac68a', true),
  (U&'\8D2D\7269', 'shopping-bag', '#f8a6b2', true),
  (U&'\623F\79DF', 'home', '#889df0', true),
  (U&'\5A31\4E50', 'gamepad', '#b77dee', true),
  (U&'\5B66\4E60', 'book-open', '#7ec8e3', true),
  (U&'\533B\7597', 'heart-pulse', '#fc736d', true),
  (U&'\5DE5\8D44', 'wallet', '#6cc48f', true),
  (U&'\526F\4E1A', 'briefcase', '#d7a95f', true),
  ('IT', 'tag', '#82d5bb', true),
  (U&'\8F66\8D37', 'tag', '#889df0', true),
  (U&'\5176\4ED6', 'tag', '#c6b493', true)
on conflict do nothing;

with default_tags(category_name, tag_name, icon_key, color) as (
  values
    (U&'\8D2D\7269', U&'\6296\97F3', 'shopping-bag', '#f8a6b2'),
    (U&'\8D2D\7269', U&'\6DD8\5B9D', 'shopping-bag', '#f8a6b2'),
    (U&'\8D2D\7269', U&'\62FC\591A\591A', 'shopping-bag', '#f8a6b2'),
    (U&'\8D2D\7269', U&'\5176\4ED6', 'tag', '#c6b493'),
    (U&'\996E\6599', U&'\5496\5561', 'coffee', '#82d5bb'),
    (U&'\996E\6599', U&'\5976\8336', 'coffee', '#f7cd67'),
    (U&'\9910\996E', U&'\4E0A\73ED\6D88\8D39', 'utensils', '#f7cd67'),
    (U&'\9910\996E', U&'\4E0A\73ED\4E4B\5916\6D88\8D39', 'utensils', '#e59266'),
    ('IT', U&'\8BDD\8D39', 'tag', '#82d5bb'),
    ('IT', U&'app\8BA2\8D2D', 'tag', '#889df0')
)
insert into public.category_tags (category_id, name, icon_key, color, is_default)
select categories.id, default_tags.tag_name, default_tags.icon_key, default_tags.color, true
from default_tags
join public.categories
  on categories.name = default_tags.category_name
 and categories.is_default = true
on conflict do nothing;

-- Promote your first admin after registering:
-- update public.profiles set role = 'admin' where email = 'your-email@example.com';

-- Calendar journal extension: holidays are local JSON in the frontend; user data below is stored in Supabase.
create table if not exists public.anniversaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  title text not null,
  type text not null default 'other' check (type in ('together', 'wedding', 'birthday', 'travel', 'other', 'proposal')),
  repeat_rule text not null default 'none' check (repeat_rule in ('none', 'yearly')),
  reminder_offset text not null default 'none',
  reminder_time time not null default '09:00',
  icon_key text not null default '💗',
  color text not null default '#f8a6b2',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  title text not null,
  category text not null default 'life' check (category in ('work', 'study', 'life', 'health', 'other')),
  time time,
  all_day boolean not null default false,
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  done boolean not null default false,
  reminder_offset text not null default 'none',
  reminder_time time not null default '09:00',
  icon_key text not null default '⭐',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  mood text not null default 'happy',
  weather text not null default 'sunny',
  summary text not null default '',
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

create table if not exists public.diary_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  diary_entry_id uuid references public.diary_entries(id) on delete set null,
  date date not null,
  path text not null,
  created_at timestamptz not null default now()
);

create index if not exists anniversaries_user_date_idx on public.anniversaries (user_id, date);
create index if not exists todos_user_date_idx on public.todos (user_id, date, done);
create index if not exists diary_images_user_date_idx on public.diary_images (user_id, date);

drop trigger if exists touch_anniversaries_updated_at on public.anniversaries;
create trigger touch_anniversaries_updated_at
before update on public.anniversaries
for each row execute procedure public.touch_updated_at();

drop trigger if exists touch_todos_updated_at on public.todos;
create trigger touch_todos_updated_at
before update on public.todos
for each row execute procedure public.touch_updated_at();

drop trigger if exists touch_diary_entries_updated_at on public.diary_entries;
create trigger touch_diary_entries_updated_at
before update on public.diary_entries
for each row execute procedure public.touch_updated_at();

alter table public.anniversaries enable row level security;
alter table public.todos enable row level security;
alter table public.diary_entries enable row level security;
alter table public.diary_images enable row level security;

drop policy if exists "anniversaries own or admin read" on public.anniversaries;
create policy "anniversaries own or admin read" on public.anniversaries for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "anniversaries own insert" on public.anniversaries;
create policy "anniversaries own insert" on public.anniversaries for insert with check (user_id = auth.uid());
drop policy if exists "anniversaries own update" on public.anniversaries;
create policy "anniversaries own update" on public.anniversaries for update using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "anniversaries own delete" on public.anniversaries;
create policy "anniversaries own delete" on public.anniversaries for delete using (user_id = auth.uid() or public.is_admin());

drop policy if exists "todos own or admin read" on public.todos;
create policy "todos own or admin read" on public.todos for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "todos own insert" on public.todos;
create policy "todos own insert" on public.todos for insert with check (user_id = auth.uid());
drop policy if exists "todos own update" on public.todos;
create policy "todos own update" on public.todos for update using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "todos own delete" on public.todos;
create policy "todos own delete" on public.todos for delete using (user_id = auth.uid() or public.is_admin());

drop policy if exists "diary entries own or admin read" on public.diary_entries;
create policy "diary entries own or admin read" on public.diary_entries for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "diary entries own insert" on public.diary_entries;
create policy "diary entries own insert" on public.diary_entries for insert with check (user_id = auth.uid());
drop policy if exists "diary entries own update" on public.diary_entries;
create policy "diary entries own update" on public.diary_entries for update using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "diary images own or admin read" on public.diary_images;
create policy "diary images own or admin read" on public.diary_images for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "diary images own insert" on public.diary_images;
create policy "diary images own insert" on public.diary_images for insert with check (user_id = auth.uid());
drop policy if exists "diary images own delete" on public.diary_images;
create policy "diary images own delete" on public.diary_images for delete using (user_id = auth.uid() or public.is_admin());

insert into storage.buckets (id, name, public)
values ('diary-images', 'diary-images', true)
on conflict (id) do update set public = true;

drop policy if exists "diary images object read" on storage.objects;
create policy "diary images object read" on storage.objects for select using (bucket_id = 'diary-images');
drop policy if exists "diary images object upload own folder" on storage.objects;
create policy "diary images object upload own folder" on storage.objects for insert with check (bucket_id = 'diary-images' and auth.uid()::text = (storage.foldername(name))[1]);
drop policy if exists "diary images object delete own folder" on storage.objects;
create policy "diary images object delete own folder" on storage.objects for delete using (bucket_id = 'diary-images' and (auth.uid()::text = (storage.foldername(name))[1] or public.is_admin()));
