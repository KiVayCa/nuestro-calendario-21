create table public.couple_wishlist (
 id uuid primary key default gen_random_uuid(),
 couple_id uuid not null references public.couples(id) on delete cascade,
 created_by uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 note text not null default '' check (char_length(note) <= 1000),
 product_url text check (char_length(product_url) <= 2048 and product_url ~* '^https?://'),
 price_cop bigint check (price_cop between 0 and 99999999999),
 priority text not null default 'normal' check (priority in ('low','normal','high')),
 visibility text not null default 'personal' check (visibility in ('personal','shared')),
 fulfilled boolean not null default false,
 created_at timestamptz not null default now()
);
create index couple_wishlist_space_idx on public.couple_wishlist(couple_id, created_at desc);
alter table public.couple_wishlist enable row level security;
revoke all on public.couple_wishlist from public, anon, authenticated;
grant select, delete on public.couple_wishlist to authenticated;
grant insert (couple_id, created_by, title, note, product_url, price_cop, priority, visibility),
 update (title, note, product_url, price_cop, priority, visibility, fulfilled) on public.couple_wishlist to authenticated;
create policy wishlist_read on public.couple_wishlist for select to authenticated
 using (public.is_couple_member(couple_id) and (visibility = 'shared' or created_by = (select auth.uid())));
create policy wishlist_add on public.couple_wishlist for insert to authenticated
 with check (public.is_couple_member(couple_id) and created_by = (select auth.uid()));
create policy wishlist_edit on public.couple_wishlist for update to authenticated
 using (public.is_couple_member(couple_id) and created_by = (select auth.uid()))
 with check (public.is_couple_member(couple_id) and created_by = (select auth.uid()));
create policy wishlist_remove on public.couple_wishlist for delete to authenticated
 using (public.is_couple_member(couple_id) and created_by = (select auth.uid()));
alter table public.couple_personalization
 drop constraint couple_personalization_module_order_check,
 drop constraint couple_personalization_hidden_modules_check,
 add constraint couple_personalization_module_order_check check(cardinality(module_order)<=27),
 add constraint couple_personalization_hidden_modules_check check(cardinality(hidden_modules)<=27);
