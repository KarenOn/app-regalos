-- =========================================================
--  Cambio 5: elegir qué regalos se ven en cada grupo
--  Tu lista es una sola; en cada grupo eliges cuáles mostrar.
--  Copia TODO este archivo en Supabase > SQL Editor > Run
-- =========================================================

create table if not exists public.group_gifts (
  group_id uuid not null references public.groups on delete cascade,
  gift_id uuid not null references public.gifts on delete cascade,
  added_at timestamptz not null default now(),
  primary key (group_id, gift_id)
);
create index if not exists group_gifts_gift_idx on public.group_gifts (gift_id);
alter table public.group_gifts enable row level security;

-- Para no cambiar lo que ya existe: los regalos actuales quedan en todos los grupos de su dueño
insert into public.group_gifts (group_id, gift_id)
select m.group_id, g.id
from public.gifts g
join public.group_members m on m.user_id = g.owner_id
on conflict do nothing;

-- ¿Puedo ver este regalo? (está en algún grupo donde yo estoy)
create or replace function public.can_see_gift(p_gift uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from group_gifts gg
    join group_members m on m.group_id = gg.group_id
    where gg.gift_id = p_gift and m.user_id = (select auth.uid())
  );
$$;

-- Quién puede ver / poner / quitar regalos en un grupo
drop policy if exists "ver regalos del grupo" on public.group_gifts;
create policy "ver regalos del grupo" on public.group_gifts for select
  using (public.is_member(group_id));
drop policy if exists "poner mi regalo en grupo" on public.group_gifts;
create policy "poner mi regalo en grupo" on public.group_gifts for insert
  with check (
    public.is_member(group_id)
    and exists (select 1 from public.gifts g where g.id = gift_id and g.owner_id = (select auth.uid()))
  );
drop policy if exists "quitar mi regalo de grupo" on public.group_gifts;
create policy "quitar mi regalo de grupo" on public.group_gifts for delete
  using (exists (select 1 from public.gifts g where g.id = gift_id and g.owner_id = (select auth.uid())));

-- ¿Ya aparté este regalo o me sumé a él? (así no lo pierdo de vista
-- aunque el dueño lo quite del grupo después)
create or replace function public.i_am_giving(p_gift uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from claims where gift_id = p_gift and claimer_id = (select auth.uid()))
      or exists (select 1 from gift_pitches where gift_id = p_gift and user_id = (select auth.uid()));
$$;

-- Regalos: los veo si son míos, si están en un grupo mío o si ya los estoy regalando
drop policy if exists "ver regalos" on public.gifts;
create policy "ver regalos" on public.gifts for select
  using (owner_id = (select auth.uid()) or public.can_see_gift(id) or public.i_am_giving(id));

-- Apartar y sumarse: solo regalos que puedo ver en algún grupo
drop policy if exists "apartar" on public.claims;
create policy "apartar" on public.claims for insert
  with check (
    claimer_id = (select auth.uid())
    and exists (
      select 1 from public.gifts g
      where g.id = gift_id and not g.shared and g.owner_id <> (select auth.uid()) and public.can_see_gift(g.id)
    )
  );
drop policy if exists "sumarme" on public.gift_pitches;
create policy "sumarme" on public.gift_pitches for insert
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.gifts g
      where g.id = gift_id and g.shared and g.owner_id <> (select auth.uid()) and public.can_see_gift(g.id)
    )
  );

-- Si alguien sale de un grupo, sus regalos dejan de verse ahí
create or replace function public.remove_gifts_on_leave()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from group_gifts gg
  using gifts g
  where gg.group_id = old.group_id and gg.gift_id = g.id and g.owner_id = old.user_id;
  return old;
end $$;
drop trigger if exists group_members_leave on public.group_members;
create trigger group_members_leave
  after delete on public.group_members
  for each row execute function public.remove_gifts_on_leave();

-- Lista de regalos de una persona; con p_group, solo los de ese grupo
drop function if exists public.list_gifts(uuid);
drop function if exists public.list_gifts(uuid, uuid);
create function public.list_gifts(p_owner uuid, p_group uuid default null)
returns table (
  id uuid, name text, price text, link text, note text, image_url text,
  priority int, created_at timestamptz, shared boolean,
  taken boolean, mine boolean, pitch_count int, i_pitch boolean, pitchers text[]
)
language sql security definer stable set search_path = public as $$
  with me as (select auth.uid() as uid)
  select g.id, g.name, g.price, g.link, g.note, g.image_url, g.priority, g.created_at, g.shared,
         case when g.owner_id = me.uid or g.shared then false else c.gift_id is not null end,
         coalesce(c.claimer_id = me.uid, false),
         case when g.owner_id = me.uid then 0
              else (select count(*)::int from gift_pitches p where p.gift_id = g.id) end,
         exists (select 1 from gift_pitches p where p.gift_id = g.id and p.user_id = me.uid),
         case when exists (select 1 from gift_pitches p where p.gift_id = g.id and p.user_id = me.uid)
              then array(select pr.name from gift_pitches p join profiles pr on pr.id = p.user_id
                         where p.gift_id = g.id and p.user_id <> me.uid order by p.created_at)
              else '{}'::text[] end
  from gifts g
  cross join me
  left join claims c on c.gift_id = g.id
  where g.owner_id = p_owner
    and (p_owner = me.uid or public.can_see_gift(g.id))
    and (p_group is null or (
      public.is_member(p_group)
      and exists (select 1 from group_gifts gg where gg.group_id = p_group and gg.gift_id = g.id)
    ))
  order by g.created_at desc;
$$;
revoke execute on function public.list_gifts(uuid, uuid) from anon;

-- Progreso del grupo: solo cuenta los regalos que están en ese grupo
create or replace function public.group_progress(p_group uuid)
returns table (total bigint, taken bigint)
language sql security definer stable set search_path = public as $$
  select count(g.id),
         count(*) filter (where c.gift_id is not null
                          or exists (select 1 from gift_pitches p where p.gift_id = g.id))
  from group_gifts gg
  join gifts g on g.id = gg.gift_id
  left join claims c on c.gift_id = g.id
  where gg.group_id = p_group
    and g.owner_id <> (select auth.uid())
    and public.is_member(p_group);
$$;
