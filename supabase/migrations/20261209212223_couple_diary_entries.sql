create table public.couple_diary_entries (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  entry_date date not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index diary_space_date on public.couple_diary_entries(couple_id, entry_date desc);
alter table public.couple_diary_entries enable row level security;
revoke all on public.couple_diary_entries from public, anon, authenticated;
grant select, delete on public.couple_diary_entries to authenticated;
grant insert (couple_id, created_by, entry_date, title, body),
  update (entry_date, title, body) on public.couple_diary_entries to authenticated;
create policy diary_read on public.couple_diary_entries for select to authenticated
  using (public.is_couple_member(couple_id));
create policy diary_write on public.couple_diary_entries for insert to authenticated
  with check (created_by = (select auth.uid()) and public.is_couple_member(couple_id));
create policy diary_edit on public.couple_diary_entries for update to authenticated
  using (created_by = (select auth.uid()) and public.is_couple_member(couple_id))
  with check (created_by = (select auth.uid()) and public.is_couple_member(couple_id));
create policy diary_delete on public.couple_diary_entries for delete to authenticated
  using (created_by = (select auth.uid()) and public.is_couple_member(couple_id));
alter publication supabase_realtime add table public.couple_diary_entries;
alter table public.couple_personalization
  drop constraint couple_personalization_module_order_check,
  drop constraint couple_personalization_hidden_modules_check,
  add constraint couple_personalization_module_order_check check(cardinality(module_order)<=26),
  add constraint couple_personalization_hidden_modules_check check(cardinality(hidden_modules)<=26);
