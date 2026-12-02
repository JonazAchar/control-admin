-- Correr una vez en Supabase > SQL Editor
create table if not exists public.control_admin_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
-- Sin políticas: nadie puede leerla desde el navegador; solo el servidor con la llave de servicio.
alter table public.control_admin_state enable row level security;
