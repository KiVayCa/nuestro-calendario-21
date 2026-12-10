alter table public.couple_diary_entries
  add constraint diary_couple_id_id_key unique (couple_id, id);

create table public.couple_diary_voices (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null,
  entry_id uuid not null unique,
  created_by uuid not null references auth.users(id),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  foreign key (couple_id, entry_id) references public.couple_diary_entries(couple_id, id) on delete cascade
);
create index diary_voices_couple_id_idx on public.couple_diary_voices(couple_id);
alter table public.couple_diary_voices enable row level security;
revoke all on public.couple_diary_voices from public, anon, authenticated;
grant select, delete on public.couple_diary_voices to authenticated;
grant insert (entry_id, couple_id, created_by, body), update (body) on public.couple_diary_voices to authenticated;

create policy diary_voice_read on public.couple_diary_voices for select to authenticated
  using (public.is_couple_member(couple_id));
create policy diary_voice_add on public.couple_diary_voices for insert to authenticated
  with check (
    public.is_couple_member(couple_id) and created_by = (select auth.uid()) and exists (
      select 1 from public.couple_diary_entries entry
      where entry.couple_id = couple_diary_voices.couple_id and entry.id = couple_diary_voices.entry_id
        and entry.created_by <> (select auth.uid())
    )
  );
create policy diary_voice_edit on public.couple_diary_voices for update to authenticated
  using (public.is_couple_member(couple_id) and created_by = (select auth.uid()))
  with check (public.is_couple_member(couple_id) and created_by = (select auth.uid()));
create policy diary_voice_delete on public.couple_diary_voices for delete to authenticated
  using (public.is_couple_member(couple_id) and created_by = (select auth.uid()));
alter publication supabase_realtime add table public.couple_diary_voices;
