create table public.couple_watchlist (
 id uuid primary key default gen_random_uuid(),
 couple_id uuid not null references public.couples(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 kind text not null check (kind in ('movie','series')),
 title text not null check (char_length(btrim(title)) between 1 and 120),
 notes text not null default '' check (char_length(notes)<=1500),
 watched_on date,
 created_at timestamptz not null default now(),
 unique (couple_id,id)
);
create table public.couple_watch_ratings (
 id uuid primary key default gen_random_uuid(),
 couple_id uuid not null,
 watch_id uuid not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 score smallint not null check (score between 1 and 5),
 created_at timestamptz not null default now(),
 unique(couple_id,watch_id,user_id),
 foreign key(couple_id,watch_id) references public.couple_watchlist(couple_id,id) on delete cascade
);
create index watchlist_couple_idx on public.couple_watchlist(couple_id,created_at);
alter table public.couple_watchlist enable row level security;
alter table public.couple_watch_ratings enable row level security;
revoke all on public.couple_watchlist, public.couple_watch_ratings from public, anon, authenticated;
grant select,delete on public.couple_watchlist, public.couple_watch_ratings to authenticated;
grant insert (couple_id,created_by,kind,title,notes),update (kind,title,notes,watched_on) on public.couple_watchlist to authenticated;
grant insert (couple_id,watch_id,user_id,score),update (score) on public.couple_watch_ratings to authenticated;
create policy watchlist_read on public.couple_watchlist for select to authenticated using (public.is_couple_member(couple_id));
create policy watchlist_add on public.couple_watchlist for insert to authenticated with check (public.is_couple_member(couple_id) and created_by=(select auth.uid()));
create policy watchlist_edit on public.couple_watchlist for update to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy watchlist_remove on public.couple_watchlist for delete to authenticated using (public.is_couple_member(couple_id));
create policy ratings_read on public.couple_watch_ratings for select to authenticated using (public.is_couple_member(couple_id));
create policy ratings_add on public.couple_watch_ratings for insert to authenticated with check (public.is_couple_member(couple_id) and user_id=(select auth.uid()));
create policy ratings_edit on public.couple_watch_ratings for update to authenticated using (public.is_couple_member(couple_id) and user_id=(select auth.uid())) with check (public.is_couple_member(couple_id) and user_id=(select auth.uid()));
create policy ratings_remove on public.couple_watch_ratings for delete to authenticated using (public.is_couple_member(couple_id) and user_id=(select auth.uid()));
alter publication supabase_realtime add table public.couple_watchlist, public.couple_watch_ratings;
alter table public.couple_personalization drop constraint couple_personalization_module_order_check,
 drop constraint couple_personalization_hidden_modules_check,
 add constraint couple_personalization_module_order_check check(cardinality(module_order)<=31),
 add constraint couple_personalization_hidden_modules_check check(cardinality(hidden_modules)<=31);
