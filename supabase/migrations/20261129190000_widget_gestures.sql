-- Explicit, revocable opt-in. The existing read capability cannot write by default.
alter table public.widget_devices add column gestures_enabled boolean not null default false;
grant select (gestures_enabled), update (gestures_enabled) on public.widget_devices to authenticated;
create policy widget_gesture_owner_update on public.widget_devices for update to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

create function public.send_widget_gesture(p_token text,p_kind text,p_request_id uuid)
returns text language plpgsql security definer set search_path='' as $$
declare device public.widget_devices; recipient uuid; label text;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' or p_request_id is null
    or p_kind is null or p_kind not in ('heart','hug','thinking') then return 'disabled'; end if;
  select * into device from public.widget_devices
    where token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and expires_at>now() for update;
  if not found or not device.gestures_enabled or not exists(select 1 from public.couple_members
    where user_id=device.user_id and couple_id=device.couple_id) then return 'disabled'; end if;
  perform pg_advisory_xact_lock(hashtextextended(device.user_id::text,0));
  if exists(select 1 from public.couple_connection where id=p_request_id and couple_id=device.couple_id
    and sender_user_id=device.user_id and kind=p_kind) then return 'sent'; end if;
  if exists(select 1 from public.couple_connection where couple_id=device.couple_id and sender_user_id=device.user_id
    and kind in ('heart','hug','thinking') and created_at>now()-interval '5 seconds') then return 'wait'; end if;
  select user_id into recipient from public.couple_members where couple_id=device.couple_id and user_id<>device.user_id order by joined_at limit 1;
  if recipient is null then return 'disabled'; end if;
  insert into public.couple_connection(id,couple_id,sender_user_id,kind,body)
    values(p_request_id,device.couple_id,device.user_id,p_kind,null);
  label := case p_kind when 'heart' then '❤️' when 'hug' then '🫂' else '💭' end;
  insert into public.notifications(couple_id,recipient_user_id,actor_user_id,event_type,title,body,target_tab,target_id)
    values(device.couple_id,recipient,device.user_id,'connection_'||p_kind,label||' Tienes un detalle de tu pareja',
      'Abre Nuestro vínculo para descubrirlo.','vinculo',p_request_id);
  return 'sent';
end $$;
revoke all on function public.send_widget_gesture(text,text,uuid) from public,anon,authenticated;
grant execute on function public.send_widget_gesture(text,text,uuid) to anon,authenticated;
