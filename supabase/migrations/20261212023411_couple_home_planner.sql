create table public.couple_home_rooms (
 id uuid primary key default gen_random_uuid(),
 couple_id uuid not null references public.couples(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 title text not null check (char_length(btrim(title)) between 1 and 120),
 notes text not null default '' check (char_length(notes)<=1500),
 budget_cop bigint check (budget_cop between 0 and 99999999999),
 created_at timestamptz not null default now(),
 unique (couple_id,id)
);
create table public.couple_home_purchases (
 id uuid primary key default gen_random_uuid(),
 couple_id uuid not null,
 room_id uuid not null,
 created_by uuid not null references auth.users(id),
 title text not null check (char_length(btrim(title)) between 1 and 120),
 notes text not null default '' check (char_length(notes)<=1500),
 product_url text check (char_length(product_url)<=2048 and product_url ~* '^https?://'),
 estimate_cop bigint check (estimate_cop between 0 and 99999999999),
 paid_cop bigint check (paid_cop between 0 and 99999999999),
 created_at timestamptz not null default now(),
 foreign key(couple_id,room_id) references public.couple_home_rooms(couple_id,id) on delete cascade
);
create index home_purchases_room_idx on public.couple_home_purchases(couple_id,room_id);
alter table public.couple_home_rooms enable row level security;
revoke all on public.couple_home_rooms from public, anon, authenticated;
grant select, delete on public.couple_home_rooms to authenticated;
grant insert (couple_id,created_by,title,notes,budget_cop),
 update (title,notes,budget_cop) on public.couple_home_rooms to authenticated;
create policy home_read on public.couple_home_rooms for select to authenticated using (public.is_couple_member(couple_id));
create policy home_add on public.couple_home_rooms for insert to authenticated with check (public.is_couple_member(couple_id) and created_by=(select auth.uid()));
create policy home_edit on public.couple_home_rooms for update to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy home_remove on public.couple_home_rooms for delete to authenticated using (public.is_couple_member(couple_id));
alter publication supabase_realtime add table public.couple_home_rooms;
alter table public.couple_home_purchases enable row level security;
revoke all on public.couple_home_purchases from public, anon, authenticated;
grant select, delete on public.couple_home_purchases to authenticated;
grant insert (couple_id,created_by,room_id,title,notes,product_url,estimate_cop,paid_cop),
 update (title,notes,product_url,estimate_cop,paid_cop) on public.couple_home_purchases to authenticated;
create policy home_read on public.couple_home_purchases for select to authenticated using (public.is_couple_member(couple_id));
create policy home_add on public.couple_home_purchases for insert to authenticated with check (public.is_couple_member(couple_id) and created_by=(select auth.uid()));
create policy home_edit on public.couple_home_purchases for update to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy home_remove on public.couple_home_purchases for delete to authenticated using (public.is_couple_member(couple_id));
alter publication supabase_realtime add table public.couple_home_purchases;
alter table public.couple_personalization drop constraint couple_personalization_module_order_check,
 drop constraint couple_personalization_hidden_modules_check,
 add constraint couple_personalization_module_order_check check(cardinality(module_order)<=30),
 add constraint couple_personalization_hidden_modules_check check(cardinality(hidden_modules)<=30);
