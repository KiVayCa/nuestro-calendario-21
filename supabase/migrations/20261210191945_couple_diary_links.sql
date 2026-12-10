alter table public.plans add constraint plans_couple_id_id_key unique (couple_id, id);
alter table public.memories add constraint memories_couple_id_id_key unique (couple_id, id);
alter table public.couple_diary_entries
  add column plan_id uuid,
  add column memory_id uuid,
  add constraint diary_plan_fk foreign key (couple_id, plan_id)
    references public.plans(couple_id, id) on delete set null (plan_id),
  add constraint diary_memory_fk foreign key (couple_id, memory_id)
    references public.memories(couple_id, id) on delete set null (memory_id);
create index diary_plan_link on public.couple_diary_entries(couple_id, plan_id) where plan_id is not null;
create index diary_memory_link on public.couple_diary_entries(couple_id, memory_id) where memory_id is not null;
grant insert (plan_id, memory_id), update (plan_id, memory_id) on public.couple_diary_entries to authenticated;
