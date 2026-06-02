-- Run this only if you already created public.savings_accounts manually.
-- It adds updated_at trigger support and RLS policies for the savings table.

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_savings_accounts_updated_at on public.savings_accounts;
create trigger touch_savings_accounts_updated_at
before update on public.savings_accounts
for each row execute procedure public.touch_updated_at();

alter table public.savings_accounts enable row level security;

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
