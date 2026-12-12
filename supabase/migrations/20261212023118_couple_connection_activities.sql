create table public.couple_connection_activities (
 id uuid primary key default gen_random_uuid(),
 couple_id uuid not null references public.couples(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 kind text not null check (kind in ('habit','quality','topic')),
 title text not null check (char_length(btrim(title)) between 1 and 120),
 notes text not null default '' check (char_length(notes)<=2000),
 scheduled_on date,
 scheduled_at time,
 completed boolean not null default false,
 created_at timestamptz not null default now(),
 unique (couple_id,id),
 check (kind <> 'quality' or scheduled_on is not null)
);
create table public.couple_habit_weeks (
 id uuid primary key default gen_random_uuid(),
 couple_id uuid not null,
 activity_id uuid not null,
 week_start date not null check (extract(isodow from week_start)=1),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 unique(couple_id, activity_id, week_start),
 foreign key(couple_id, activity_id) references public.couple_connection_activities(couple_id,id) on delete cascade
);
create index couple_connection_activities_space_idx on public.couple_connection_activities(couple_id,created_at);
alter table public.couple_connection_activities enable row level security;
revoke all on public.couple_connection_activities from public, anon, authenticated;
grant select, delete on public.couple_connection_activities to authenticated;
grant insert (couple_id,created_by,kind,title,notes,scheduled_on,scheduled_at) on public.couple_connection_activities to authenticated;
create policy connection_read on public.couple_connection_activities for select to authenticated using (public.is_couple_member(couple_id));
create policy connection_add on public.couple_connection_activities for insert to authenticated with check (public.is_couple_member(couple_id) and created_by=(select auth.uid()));
create policy connection_remove on public.couple_connection_activities for delete to authenticated using (public.is_couple_member(couple_id));
alter publication supabase_realtime add table public.couple_connection_activities;
create index couple_habit_weeks_space_idx on public.couple_habit_weeks(couple_id,created_at);
alter table public.couple_habit_weeks enable row level security;
revoke all on public.couple_habit_weeks from public, anon, authenticated;
grant select, delete on public.couple_habit_weeks to authenticated;
grant insert (couple_id,created_by,activity_id,week_start) on public.couple_habit_weeks to authenticated;
create policy connection_read on public.couple_habit_weeks for select to authenticated using (public.is_couple_member(couple_id));
create policy connection_add on public.couple_habit_weeks for insert to authenticated with check (public.is_couple_member(couple_id) and created_by=(select auth.uid()) and exists(select 1 from public.couple_connection_activities a where a.id=activity_id and a.couple_id=couple_habit_weeks.couple_id and a.kind='habit'));
create policy connection_remove on public.couple_habit_weeks for delete to authenticated using (public.is_couple_member(couple_id));
alter publication supabase_realtime add table public.couple_habit_weeks;
grant update (title,notes,scheduled_on,scheduled_at,completed) on public.couple_connection_activities to authenticated;
create policy connection_edit on public.couple_connection_activities for update to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
alter table public.couple_personalization drop constraint couple_personalization_module_order_check,
 drop constraint couple_personalization_hidden_modules_check,
 add constraint couple_personalization_module_order_check check(cardinality(module_order)<=29),
 add constraint couple_personalization_hidden_modules_check check(cardinality(hidden_modules)<=29);
