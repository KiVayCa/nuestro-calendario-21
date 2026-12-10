alter table public.couple_chat_messages add column read_at timestamptz;

create function public.mark_couple_chat_read(p_couple_id uuid, p_message_ids uuid[])
returns void language sql security definer set search_path = '' as $$
  update public.couple_chat_messages
     set read_at = now()
   where couple_id = p_couple_id
     and id = any(p_message_ids)
     and cardinality(p_message_ids) <= 100
     and read_at is null
     and deleted_at is null
     and created_by <> (select auth.uid())
     and public.is_couple_member(p_couple_id);
$$;
revoke all on function public.mark_couple_chat_read(uuid, uuid[]) from public, anon;
grant execute on function public.mark_couple_chat_read(uuid, uuid[]) to authenticated;
