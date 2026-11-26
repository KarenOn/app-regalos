-- =========================================================
--  Cambio 2: editar / archivar / eliminar grupos,
--  evitar grupos duplicados y acelerar las consultas.
--  Copia TODO este archivo en Supabase > SQL Editor > Run
-- =========================================================

-- Grupos archivados
alter table public.groups add column if not exists archived boolean not null default false;

-- Índices para que las búsquedas sean rápidas
create index if not exists group_members_user_idx on public.group_members (user_id);
create index if not exists gifts_owner_idx       on public.gifts (owner_id);
create index if not exists claims_claimer_idx    on public.claims (claimer_id);
create index if not exists groups_creator_idx    on public.groups (created_by);

-- Funciones de ayuda más rápidas (auth.uid() se calcula una sola vez)
create or replace function public.is_member(g uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and user_id = (select auth.uid()));
$$;

create or replace function public.shares_group(other uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select other = (select auth.uid()) or exists (
    select 1 from group_members a
    join group_members b on a.group_id = b.group_id
    where a.user_id = (select auth.uid()) and b.user_id = other
  );
$$;

-- Solo quien creó el grupo puede eliminarlo (editar ya estaba permitido)
drop policy if exists "borrar mi grupo" on public.groups;
create policy "borrar mi grupo" on public.groups for delete
  using (created_by = (select auth.uid()));

-- Crear grupo SIN duplicados: si tocas el botón dos veces,
-- devuelve el grupo que acabas de crear en vez de hacer otro.
create or replace function public.create_group(p_name text, p_date date default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid; code text; i int; me uuid := auth.uid();
begin
  if me is null then raise exception 'No has iniciado sesión'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Ponle un nombre al grupo'; end if;

  perform pg_advisory_xact_lock(hashtext(me::text));
  select id into gid from groups
   where created_by = me and name = trim(p_name) and created_at > now() - interval '1 minute'
   limit 1;
  if gid is not null then return gid; end if;

  loop
    code := '';
    for i in 1..6 loop
      code := code || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from groups where invite_code = code);
  end loop;
  insert into groups (name, event_date, invite_code, created_by)
  values (trim(p_name), p_date, code, me)
  returning id into gid;
  insert into group_members (group_id, user_id) values (gid, me);
  return gid;
end $$;
