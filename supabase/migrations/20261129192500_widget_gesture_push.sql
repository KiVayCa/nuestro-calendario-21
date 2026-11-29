-- Queue only authenticated-by-capability widget gestures for the existing push worker.
create or replace function public.send_widget_gesture(p_token text,p_kind text,p_request_id uuid)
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
  insert into public.notifications(couple_id,recipient_user_id,actor_user_id,event_type,title,body,target_tab,target_id,reminder_key)
    values(device.couple_id,recipient,device.user_id,'connection_'||p_kind,label||' Tienes un detalle de tu pareja',
      'Abre Nuestro vínculo para descubrirlo.','vinculo',p_request_id,'widget:'||p_request_id::text);
  return 'sent';
end $$;

create function public.claim_widget_gesture_push(p_token text)
returns table(id uuid,couple_id uuid,recipient_user_id uuid,title text,body text,target_id uuid,reminder_key text,push_results jsonb,lease timestamptz)
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from vault.decrypted_secrets where name='plan_reminder_worker_token' and decrypted_secret=p_token) then
    raise insufficient_privilege using message='Invalid reminder worker token';
  end if;
  return query with pending as (
    select n.id from public.notifications n
    where n.event_type in ('connection_heart','connection_hug','connection_thinking')
      and n.reminder_key='widget:'||n.target_id::text and n.target_tab='vinculo'
      and n.plan_push_done_at is null
      and (n.plan_push_claimed_at is null or n.plan_push_claimed_at<now()-interval '2 minutes')
      and n.created_at>=now()-interval '20 minutes'
      and exists(select 1 from public.couple_connection c where c.id=n.target_id and c.couple_id=n.couple_id and c.sender_user_id=n.actor_user_id and n.event_type='connection_'||c.kind)
      and exists(select 1 from public.couple_members m where m.couple_id=n.couple_id and m.user_id=n.recipient_user_id)
      and exists(select 1 from public.couple_members m where m.couple_id=n.couple_id and m.user_id=n.actor_user_id)
    order by n.created_at limit 5 for update skip locked
  ) update public.notifications n set plan_push_claimed_at=now() from pending where n.id=pending.id
    returning n.id,n.couple_id,n.recipient_user_id,n.title,n.body,n.target_id,n.reminder_key,n.plan_push_results,n.plan_push_claimed_at;
end $$;
revoke all on function public.claim_widget_gesture_push(text) from public,anon,authenticated;
grant execute on function public.claim_widget_gesture_push(text) to service_role;

create function public.record_widget_gesture_push(p_id uuid,p_lease timestamptz,p_results jsonb,p_done boolean)
returns void language sql set search_path='' as $$
 update public.notifications set plan_push_results=plan_push_results||p_results,
   plan_push_done_at=case when p_done then now() else null end
 where id=p_id and plan_push_claimed_at=p_lease and event_type in ('connection_heart','connection_hug','connection_thinking')
   and reminder_key='widget:'||target_id::text;
$$;
revoke all on function public.record_widget_gesture_push(uuid,timestamptz,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.record_widget_gesture_push(uuid,timestamptz,jsonb,boolean) to service_role;
