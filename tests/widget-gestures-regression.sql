begin;
insert into auth.users(id,email) values ('11000000-0000-4000-8000-000000000091','widget-gesture-a@example.invalid'),('11000000-0000-4000-8000-000000000092','widget-gesture-b@example.invalid');
insert into public.couples(id,name,created_by) values ('21000000-0000-4000-8000-000000000091','Gesture test','11000000-0000-4000-8000-000000000091');
insert into public.couple_members(couple_id,user_id) values ('21000000-0000-4000-8000-000000000091','11000000-0000-4000-8000-000000000091'),('21000000-0000-4000-8000-000000000091','11000000-0000-4000-8000-000000000092');
do $$
declare d uuid; u uuid:='11000000-0000-4000-8000-000000000091'; c uuid:='21000000-0000-4000-8000-000000000091'; t text:=repeat('2',64); r uuid:=gen_random_uuid();
begin
 insert into public.widget_devices(user_id,couple_id,token_hash) values(u,c,encode(extensions.digest(t,'sha256'),'hex')) returning id into d;
 if public.send_widget_gesture(t,'heart',r)<>'disabled' then raise exception 'default permission'; end if;
 update public.widget_devices set gestures_enabled=true where id=d;
 if public.send_widget_gesture(t,'compliment',r)<>'disabled' then raise exception 'invalid gesture'; end if;
 if public.send_widget_gesture(repeat('3',64),'heart',r)<>'disabled' then raise exception 'invalid token'; end if;
 if public.send_widget_gesture(t,'heart',r)<>'sent' or public.send_widget_gesture(t,'heart',r)<>'sent' then raise exception 'send/retry'; end if;
 if (select count(*) from public.notifications where target_id=r and event_type='connection_heart' and reminder_key='widget:'||r::text)<>1 then raise exception 'notification'; end if;
 if public.send_widget_gesture(t,'hug',gen_random_uuid())<>'wait' then raise exception 'cooldown'; end if;
 update public.widget_devices set gestures_enabled=false where id=d;
 if public.send_widget_gesture(t,'thinking',gen_random_uuid())<>'disabled' then raise exception 'revocation'; end if;
end $$;
rollback;
