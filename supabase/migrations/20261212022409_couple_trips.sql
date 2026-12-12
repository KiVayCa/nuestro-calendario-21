create table public.couple_trips (
 id uuid primary key default gen_random_uuid(),
 couple_id uuid not null references public.couples(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 title text not null check (char_length(btrim(title)) between 1 and 120),
 start_date date not null,
 end_date date not null check (end_date >= start_date),
 budget_cop bigint check (budget_cop between 0 and 99999999999),
 created_at timestamptz not null default now(),
 unique (couple_id, id)
);
create table public.couple_trip_items (
 id uuid primary key default gen_random_uuid(),
 couple_id uuid not null,
 trip_id uuid not null,
 created_by uuid not null references auth.users(id),
 kind text not null check (kind in ('itinerary','stay','booking','packing','expense')),
 title text not null check (char_length(btrim(title)) between 1 and 120),
 details text not null default '' check (char_length(details)<=1500),
 item_date date,
 item_time time,
 amount_cop bigint check (amount_cop between 0 and 99999999999),
 done boolean not null default false,
 created_at timestamptz not null default now(),
 foreign key (couple_id, trip_id) references public.couple_trips(couple_id,id) on delete cascade,
 check (kind <> 'expense' or amount_cop is not null)
);
create index trip_items_trip_idx on public.couple_trip_items(couple_id,trip_id);
alter table public.couple_trips enable row level security;
revoke all on public.couple_trips from public, anon, authenticated;
grant select, delete on public.couple_trips to authenticated;
grant insert (couple_id,created_by,title,start_date,end_date,budget_cop),
 update (title,start_date,end_date,budget_cop) on public.couple_trips to authenticated;
create policy trip_read on public.couple_trips for select to authenticated using (public.is_couple_member(couple_id));
create policy trip_add on public.couple_trips for insert to authenticated with check (public.is_couple_member(couple_id) and created_by=(select auth.uid()));
create policy trip_edit on public.couple_trips for update to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy trip_remove on public.couple_trips for delete to authenticated using (public.is_couple_member(couple_id));
alter publication supabase_realtime add table public.couple_trips;
alter table public.couple_trip_items enable row level security;
revoke all on public.couple_trip_items from public, anon, authenticated;
grant select, delete on public.couple_trip_items to authenticated;
grant insert (couple_id,created_by,trip_id,kind,title,details,item_date,item_time,amount_cop),
 update (kind,title,details,item_date,item_time,amount_cop,done) on public.couple_trip_items to authenticated;
create policy trip_read on public.couple_trip_items for select to authenticated using (public.is_couple_member(couple_id));
create policy trip_add on public.couple_trip_items for insert to authenticated with check (public.is_couple_member(couple_id) and created_by=(select auth.uid()));
create policy trip_edit on public.couple_trip_items for update to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy trip_remove on public.couple_trip_items for delete to authenticated using (public.is_couple_member(couple_id));
alter publication supabase_realtime add table public.couple_trip_items;
alter table public.couple_personalization drop constraint couple_personalization_module_order_check,
 drop constraint couple_personalization_hidden_modules_check,
 add constraint couple_personalization_module_order_check check(cardinality(module_order)<=28),
 add constraint couple_personalization_hidden_modules_check check(cardinality(hidden_modules)<=28);
