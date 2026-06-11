alter table public.anniversaries
drop constraint if exists anniversaries_type_check;

alter table public.anniversaries
add constraint anniversaries_type_check
check (type in ('together', 'wedding', 'birthday', 'travel', 'other', 'proposal'));
