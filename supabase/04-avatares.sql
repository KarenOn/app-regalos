-- =========================================================
--  Cambio 4: avatar elegido por cada persona
--  Copia TODO este archivo en Supabase > SQL Editor > Run
-- =========================================================
alter table public.profiles add column if not exists avatar text;
