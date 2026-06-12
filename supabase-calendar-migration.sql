create extension if not exists pgcrypto;

create table if not exists public.anniversaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  title text not null,
  type text not null default 'other' check (type in ('together', 'wedding', 'birthday', 'travel', 'other')),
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

drop trigger if exists update_anniversaries_updated_at on public.anniversaries;
create trigger update_anniversaries_updated_at
before update on public.anniversaries
for each row execute function public.touch_updated_at();

drop trigger if exists update_todos_updated_at on public.todos;
create trigger update_todos_updated_at
before update on public.todos
for each row execute function public.touch_updated_at();

drop trigger if exists update_diary_entries_updated_at on public.diary_entries;
create trigger update_diary_entries_updated_at
before update on public.diary_entries
for each row execute function public.touch_updated_at();

alter table public.anniversaries enable row level security;
alter table public.todos enable row level security;
alter table public.diary_entries enable row level security;
alter table public.diary_images enable row level security;

drop policy if exists "anniversaries own or admin read" on public.anniversaries;
create policy "anniversaries own or admin read"
on public.anniversaries for select
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "anniversaries own insert" on public.anniversaries;
create policy "anniversaries own insert"
on public.anniversaries for insert
with check (user_id = auth.uid());

drop policy if exists "anniversaries own update" on public.anniversaries;
create policy "anniversaries own update"
on public.anniversaries for update
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "anniversaries own delete" on public.anniversaries;
create policy "anniversaries own delete"
on public.anniversaries for delete
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "todos own or admin read" on public.todos;
create policy "todos own or admin read"
on public.todos for select
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "todos own insert" on public.todos;
create policy "todos own insert"
on public.todos for insert
with check (user_id = auth.uid());

drop policy if exists "todos own update" on public.todos;
create policy "todos own update"
on public.todos for update
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "todos own delete" on public.todos;
create policy "todos own delete"
on public.todos for delete
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "diary entries own or admin read" on public.diary_entries;
create policy "diary entries own or admin read"
on public.diary_entries for select
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "diary entries own insert" on public.diary_entries;
create policy "diary entries own insert"
on public.diary_entries for insert
with check (user_id = auth.uid());

drop policy if exists "diary entries own update" on public.diary_entries;
create policy "diary entries own update"
on public.diary_entries for update
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "diary images own or admin read" on public.diary_images;
create policy "diary images own or admin read"
on public.diary_images for select
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "diary images own insert" on public.diary_images;
create policy "diary images own insert"
on public.diary_images for insert
with check (user_id = auth.uid());

drop policy if exists "diary images own delete" on public.diary_images;
create policy "diary images own delete"
on public.diary_images for delete
using (user_id = auth.uid() or public.is_admin());

insert into storage.buckets (id, name, public)
values ('diary-images', 'diary-images', true)
on conflict (id) do update set public = true;

drop policy if exists "diary images object read" on storage.objects;
create policy "diary images object read"
on storage.objects for select
using (bucket_id = 'diary-images');

drop policy if exists "diary images object upload own folder" on storage.objects;
create policy "diary images object upload own folder"
on storage.objects for insert
with check (
  bucket_id = 'diary-images'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "diary images object delete own folder" on storage.objects;
create policy "diary images object delete own folder"
on storage.objects for delete
using (
  bucket_id = 'diary-images'
  and (auth.uid()::text = (storage.foldername(name))[1] or public.is_admin())
);
