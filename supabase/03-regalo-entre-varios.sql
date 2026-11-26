-- =========================================================
--  Cambio 3: "Regalo entre varios"
--  Un regalo caro que varias personas pagan juntas.
--  Mientras más personas se suman, menos pone cada una.
--  Copia TODO este archivo en Supabase > SQL Editor > Run
-- =========================================================

alter table public.gifts add column if not exists shared boolean not null default false;

-- Quiénes se sumaron a un regalo entre varios
create table if not exists public.gift_pitches (
  gift_id uuid not null references public.gifts on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (gift_id, user_id)
);
create index if not exists gift_pitches_user_idx on public.gift_pitches (user_id);
alter table public.gift_pitches enable row level security;

-- ¿Ya me sumé a este regalo?
create or replace function public.is_pitching(p_gift uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from gift_pitches where gift_id = p_gift and user_id = (select auth.uid()));
$$;

-- Ves quiénes participan SOLO si tú también participas (para coordinarse).
-- El dueño del regalo nunca ve nada (sorpresa).
drop policy if exists "ver participantes" on public.gift_pitches;
create policy "ver participantes" on public.gift_pitches for select
  using (user_id = (select auth.uid()) or public.is_pitching(gift_id));
drop policy if exists "sumarme" on public.gift_pitches;
create policy "sumarme" on public.gift_pitches for insert
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.gifts g
      where g.id = gift_id and g.shared and g.owner_id <> (select auth.uid()) and public.shares_group(g.owner_id)
    )
  );
drop policy if exists "salirme" on public.gift_pitches;
create policy "salirme" on public.gift_pitches for delete
  using (user_id = (select auth.uid()));

-- Un regalo entre varios no se puede apartar de forma individual
drop policy if exists "apartar" on public.claims;
create policy "apartar" on public.claims for insert
  with check (
    claimer_id = (select auth.uid())
    and exists (
      select 1 from public.gifts g
      where g.id = gift_id and not g.shared and g.owner_id <> (select auth.uid()) and public.shares_group(g.owner_id)
    )
  );

-- Si el dueño cambia un regalo entre "normal" y "entre varios", se reinicia
create or replace function public.reset_on_shared_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.shared is distinct from old.shared then
    delete from claims where gift_id = new.id;
    delete from gift_pitches where gift_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists gifts_shared_change on public.gifts;
create trigger gifts_shared_change
  after update of shared on public.gifts
  for each row execute function public.reset_on_shared_change();

-- Lista de regalos con la info de "entre varios"
drop function if exists public.list_gifts(uuid);
create function public.list_gifts(p_owner uuid)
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
    and (p_owner = me.uid or public.shares_group(p_owner))
  order by g.created_at desc;
$$;
revoke execute on function public.list_gifts(uuid) from anon;

-- El progreso del grupo cuenta también los regalos entre varios que ya tienen gente
create or replace function public.group_progress(p_group uuid)
returns table (total bigint, taken bigint)
language sql security definer stable set search_path = public as $$
  select count(g.id),
         count(*) filter (where c.gift_id is not null
                          or exists (select 1 from gift_pitches p where p.gift_id = g.id))
  from group_members m
  join gifts g on g.owner_id = m.user_id
  left join claims c on c.gift_id = g.id
  where m.group_id = p_group
    and m.user_id <> (select auth.uid())
    and public.is_member(p_group);
$$;
