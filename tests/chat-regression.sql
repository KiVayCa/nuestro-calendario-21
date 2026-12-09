begin;
insert into auth.users(id,email) values
 ('11000000-0000-4000-8000-000000000081','chat-a@example.invalid'),
 ('11000000-0000-4000-8000-000000000082','chat-b@example.invalid'),
 ('11000000-0000-4000-8000-000000000083','chat-c@example.invalid');
insert into public.couples(id,name,created_by) values
 ('21000000-0000-4000-8000-000000000081','Chat A','11000000-0000-4000-8000-000000000081'),
 ('21000000-0000-4000-8000-000000000082','Chat B','11000000-0000-4000-8000-000000000083');
insert into public.couple_members(couple_id,user_id) values
 ('21000000-0000-4000-8000-000000000081','11000000-0000-4000-8000-000000000081'),
 ('21000000-0000-4000-8000-000000000081','11000000-0000-4000-8000-000000000082'),
 ('21000000-0000-4000-8000-000000000082','11000000-0000-4000-8000-000000000083');
set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000081',true);
insert into public.couple_chat_messages(couple_id,created_by,body)
 values ('21000000-0000-4000-8000-000000000081',auth.uid(),'fixture');
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000082',true);
do $$ declare parent uuid; begin
 select id into strict parent from public.couple_chat_messages where body='fixture';
 insert into public.couple_chat_messages(couple_id,created_by,body,reply_to)
 values ('21000000-0000-4000-8000-000000000081',auth.uid(),'reply',parent);
 perform set_config('chat_test.parent',parent::text,true);
 begin
   insert into public.couple_chat_messages(couple_id,created_by,body)
   values ('21000000-0000-4000-8000-000000000081','11000000-0000-4000-8000-000000000081','spoof');
   raise exception 'Spoofed author accepted';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000083',true);
do $$ begin
 if exists(select 1 from public.couple_chat_messages) then raise exception 'Chat leaked'; end if;
 begin
   insert into public.couple_chat_messages(couple_id,created_by,body,reply_to)
   values ('21000000-0000-4000-8000-000000000082',auth.uid(),'foreign reply',current_setting('chat_test.parent')::uuid);
   raise exception 'Cross-couple reply accepted';
 exception when foreign_key_violation then null; end;
end $$;
set local role anon;
do $$ begin
 begin perform id from public.couple_chat_messages; raise exception 'Anonymous access'; exception when insufficient_privilege then null; end;
end $$;
rollback;
