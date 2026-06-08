-- Adds first-level category sub-tags for Island Ledger.
-- Run this in Supabase SQL Editor for an existing Island Ledger project.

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

alter table public.ledger_records
add column if not exists category_tag_id uuid references public.category_tags(id) on delete restrict;

create unique index if not exists category_tags_default_name_idx
on public.category_tags (category_id, name)
where is_default = true;

create unique index if not exists category_tags_user_name_idx
on public.category_tags (user_id, category_id, name)
where is_default = false;

alter table public.category_tags enable row level security;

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

insert into public.categories (name, icon_key, color, is_default)
values
  ('IT', 'tag', '#82d5bb', true),
  (U&'\8F66\8D37', 'tag', '#889df0', true)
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
