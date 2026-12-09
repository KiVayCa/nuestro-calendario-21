alter table public.couple_chat_messages
  drop constraint couple_chat_messages_body_check,
  add column attachment_path text,
  add column attachment_kind text,
  add column edited_at timestamptz,
  add column deleted_at timestamptz,
  add constraint chat_content check (
    char_length(body) <= 2000 and
    (deleted_at is not null or length(btrim(body)) > 0 or attachment_path is not null) and
    (deleted_at is null or body = '') and
    ((attachment_path is null and attachment_kind is null) or
     (attachment_path is not null and attachment_kind is not null and attachment_kind in ('image','audio') and
      attachment_path ~ ('^' || couple_id || '/' || created_by || '/[0-9a-f-]{36}$')))
  );
grant insert (attachment_path, attachment_kind) on public.couple_chat_messages to authenticated;
grant update (body, edited_at, deleted_at) on public.couple_chat_messages to authenticated;
create policy chat_update_own on public.couple_chat_messages for update to authenticated
  using (created_by = (select auth.uid()) and public.is_couple_member(couple_id) and deleted_at is null)
  with check (created_by = (select auth.uid()) and public.is_couple_member(couple_id));
create table public.couple_chat_reactions (
  couple_id uuid not null,
  message_id uuid not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  emoji text check (emoji in ('❤️','🥰','😂','👍','😮','🫂')),
  created_at timestamptz not null default now(),
  primary key (message_id, created_by),
  foreign key (couple_id,message_id) references public.couple_chat_messages(couple_id,id) on delete cascade
);
create index chat_reactions_space on public.couple_chat_reactions(couple_id,created_at desc);
alter table public.couple_chat_reactions enable row level security;
revoke all on public.couple_chat_reactions from public, anon, authenticated;
grant select on public.couple_chat_reactions to authenticated;
grant insert (couple_id,message_id,created_by,emoji), update (emoji) on public.couple_chat_reactions to authenticated;
create policy chat_reaction_read on public.couple_chat_reactions for select to authenticated
  using (public.is_couple_member(couple_id));
create policy chat_reaction_add on public.couple_chat_reactions for insert to authenticated
  with check (created_by = (select auth.uid()) and public.is_couple_member(couple_id));
create policy chat_reaction_change on public.couple_chat_reactions for update to authenticated
  using (created_by = (select auth.uid()) and public.is_couple_member(couple_id))
  with check (created_by = (select auth.uid()) and public.is_couple_member(couple_id));
alter publication supabase_realtime add table public.couple_chat_reactions;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('couple-chat-media','couple-chat-media',false,10485760,
  array['image/jpeg','image/png','image/webp','image/gif','audio/webm','audio/ogg','audio/mpeg','audio/mp4','audio/wav','audio/aac','audio/x-m4a']);
create policy chat_media_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'couple-chat-media' and
    (storage.foldername(name))[2] = (select auth.uid())::text and
    case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
      then public.is_couple_member((storage.foldername(name))[1]::uuid) else false end);
create policy chat_media_read on storage.objects for select to authenticated
  using (bucket_id = 'couple-chat-media' and exists (
    select 1 from public.couple_chat_messages m
    where m.attachment_path = name and m.deleted_at is null and public.is_couple_member(m.couple_id)
  ));
create index chat_attachment_path on public.couple_chat_messages(attachment_path) where attachment_path is not null;
