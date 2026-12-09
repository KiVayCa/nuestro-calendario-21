create table public.couple_chat_messages (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  reply_to uuid,
  unique (couple_id, id),
  foreign key (couple_id, reply_to) references public.couple_chat_messages(couple_id, id) on delete set null (reply_to),
  check (reply_to is distinct from id)
);
create index couple_chat_history on public.couple_chat_messages(couple_id, created_at desc, id);
alter table public.couple_chat_messages enable row level security;
revoke all on public.couple_chat_messages from public, anon, authenticated;
grant select on public.couple_chat_messages to authenticated;
grant insert (couple_id, created_by, body, reply_to) on public.couple_chat_messages to authenticated;
create policy chat_read on public.couple_chat_messages for select to authenticated
  using (public.is_couple_member(couple_id));
create policy chat_send on public.couple_chat_messages for insert to authenticated
  with check (created_by = (select auth.uid()) and public.is_couple_member(couple_id));
alter publication supabase_realtime add table public.couple_chat_messages;
