-- =========================================================
--  App de Regalos — Base de datos
--  Copia TODO este archivo en Supabase > SQL Editor > Run
-- =========================================================

-- ---------- TABLAS ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  event_date date,
  invite_code text not null unique,
  created_by uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  name text not null,
  price text,
  link text,
  note text,
  image_url text,
  priority int not null default 2 check (priority between 1 and 3),
  created_at timestamptz not null default now()
);

-- Un regalo solo puede ser apartado por UNA persona (gift_id es la llave)
create table if not exists public.claims (
  gift_id uuid primary key references public.gifts on delete cascade,
  claimer_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------- PERFIL AUTOMÁTICO AL REGISTRARSE ----------

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', ''));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- FUNCIONES DE AYUDA ----------

create or replace function public.is_member(g uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and user_id = auth.uid());
$$;

create or replace function public.shares_group(other uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from group_members a
    join group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- ---------- SEGURIDAD (RLS) ----------

alter table public.profiles      enable row level security;
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.gifts         enable row level security;
alter table public.claims        enable row level security;

-- Perfiles: me veo a mí y a quienes están en mis grupos
drop policy if exists "ver perfiles" on public.profiles;
create policy "ver perfiles" on public.profiles for select
  using (id = auth.uid() or public.shares_group(id));
drop policy if exists "editar mi perfil" on public.profiles;
create policy "editar mi perfil" on public.profiles for update
  using (id = auth.uid());

-- Grupos: solo los míos (crear y unirse se hace con funciones de abajo)
drop policy if exists "ver mis grupos" on public.groups;
create policy "ver mis grupos" on public.groups for select
  using (public.is_member(id));
drop policy if exists "editar mi grupo" on public.groups;
create policy "editar mi grupo" on public.groups for update
  using (created_by = auth.uid());

-- Miembros
drop policy if exists "ver miembros" on public.group_members;
create policy "ver miembros" on public.group_members for select
  using (public.is_member(group_id));
drop policy if exists "salir del grupo" on public.group_members;
create policy "salir del grupo" on public.group_members for delete
  using (user_id = auth.uid());

-- Regalos: veo los míos y los de mis grupos; solo edito los míos
drop policy if exists "ver regalos" on public.gifts;
create policy "ver regalos" on public.gifts for select
  using (owner_id = auth.uid() or public.shares_group(owner_id));
drop policy if exists "crear regalo" on public.gifts;
create policy "crear regalo" on public.gifts for insert
  with check (owner_id = auth.uid());
drop policy if exists "editar regalo" on public.gifts;
create policy "editar regalo" on public.gifts for update
  using (owner_id = auth.uid());
drop policy if exists "borrar regalo" on public.gifts;
create policy "borrar regalo" on public.gifts for delete
  using (owner_id = auth.uid());

-- Apartados: ANÓNIMOS. Cada quien solo ve los suyos.
-- Nadie puede apartar sus propios regalos.
drop policy if exists "ver mis apartados" on public.claims;
create policy "ver mis apartados" on public.claims for select
  using (claimer_id = auth.uid());
drop policy if exists "apartar" on public.claims;
create policy "apartar" on public.claims for insert
  with check (
    claimer_id = auth.uid()
    and exists (
      select 1 from public.gifts g
      where g.id = gift_id and g.owner_id <> auth.uid() and public.shares_group(g.owner_id)
    )
  );
drop policy if exists "soltar" on public.claims;
create policy "soltar" on public.claims for delete
  using (claimer_id = auth.uid());

-- ---------- FUNCIONES QUE USA LA APP ----------

-- Crear grupo (genera código de invitación y te agrega como miembro)
create or replace function public.create_group(p_name text, p_date date default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid; code text; i int;
begin
  if auth.uid() is null then raise exception 'No has iniciado sesión'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Ponle un nombre al grupo'; end if;
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from groups where invite_code = code);
  end loop;
  insert into groups (name, event_date, invite_code, created_by)
  values (trim(p_name), p_date, code, auth.uid())
  returning id into gid;
  insert into group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end $$;

-- Unirse a un grupo con el código
create or replace function public.join_group(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'No has iniciado sesión'; end if;
  select id into gid from groups where invite_code = upper(trim(p_code));
  if gid is null then raise exception 'Ese código no existe'; end if;
  insert into group_members (group_id, user_id) values (gid, auth.uid())
  on conflict do nothing;
  return gid;
end $$;

-- Lista de regalos de una persona con estado anónimo:
--   taken = alguien lo apartó (el dueño SIEMPRE ve false: modo sorpresa)
--   mine  = lo aparté yo
create or replace function public.list_gifts(p_owner uuid)
returns table (
  id uuid, name text, price text, link text, note text, image_url text,
  priority int, created_at timestamptz, taken boolean, mine boolean
)
language sql security definer stable set search_path = public as $$
  select g.id, g.name, g.price, g.link, g.note, g.image_url, g.priority, g.created_at,
         case when g.owner_id = auth.uid() then false else c.gift_id is not null end,
         coalesce(c.claimer_id = auth.uid(), false)
  from gifts g
  left join claims c on c.gift_id = g.id
  where g.owner_id = p_owner
    and (p_owner = auth.uid() or public.shares_group(p_owner))
  order by g.created_at desc;
$$;

-- Progreso del grupo: cuántos regalos de los DEMÁS ya fueron apartados
create or replace function public.group_progress(p_group uuid)
returns table (total bigint, taken bigint)
language sql security definer stable set search_path = public as $$
  select count(g.id), count(c.gift_id)
  from group_members m
  join gifts g on g.owner_id = m.user_id
  left join claims c on c.gift_id = g.id
  where m.group_id = p_group
    and m.user_id <> auth.uid()
    and public.is_member(p_group);
$$;

-- Solo usuarios con sesión pueden usar las funciones
revoke execute on function public.create_group(text, date) from anon;
revoke execute on function public.join_group(text) from anon;
revoke execute on function public.list_gifts(uuid) from anon;
revoke execute on function public.group_progress(uuid) from anon;

-- Después de este archivo, ejecuta también: 02-grupos-y-velocidad.sql
-- Y después: 03-regalo-entre-varios.sql
-- Y después: 04-avatares.sql
-- Y después: 05-regalos-por-grupo.sql
