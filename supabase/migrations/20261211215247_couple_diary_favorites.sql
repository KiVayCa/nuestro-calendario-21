create table public.couple_diary_favorites (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null,
  entry_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (couple_id, user_id, entry_id),
  foreign key (couple_id, entry_id) references public.couple_diary_entries(couple_id, id) on delete cascade
);
create index diary_favorites_entry_idx on public.couple_diary_favorites(couple_id, entry_id);
alter table public.couple_diary_favorites enable row level security;
revoke all on public.couple_diary_favorites from public, anon, authenticated;
grant select, delete on public.couple_diary_favorites to authenticated;
grant insert (couple_id, entry_id, user_id) on public.couple_diary_favorites to authenticated;
create policy diary_favorite_read on public.couple_diary_favorites for select to authenticated
  using (user_id = (select auth.uid()) and public.is_couple_member(couple_id));
create policy diary_favorite_add on public.couple_diary_favorites for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_couple_member(couple_id));
create policy diary_favorite_remove on public.couple_diary_favorites for delete to authenticated
  using (user_id = (select auth.uid()) and public.is_couple_member(couple_id));
