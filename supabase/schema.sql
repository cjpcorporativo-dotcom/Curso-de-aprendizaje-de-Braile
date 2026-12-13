-- =====================================================================
--  Braille Universal — Esquema Supabase
--  Tablas, RLS, lista blanca, cuotas diarias, progreso y Storage.
--  Ejecutar completo en: Supabase Dashboard → SQL Editor → New query.
--  Es idempotente: puede ejecutarse varias veces.
-- =====================================================================

create extension if not exists citext;

-- ---------------------------------------------------------------------
-- 1. Lista blanca de usuarios autorizados
-- ---------------------------------------------------------------------
create table if not exists public.authorized_users (
  id          uuid primary key default gen_random_uuid(),
  email       citext not null unique,
  full_name   text,
  role        text not null default 'student'
              check (role in ('admin', 'student', 'teacher')),
  is_active   boolean not null default true,
  daily_limit integer not null default 15 check (daily_limit >= 0),
  created_at  timestamptz not null default now()
);

comment on table public.authorized_users is
  'Lista blanca: solo estos correos (is_active = true) pueden registrarse e iniciar sesión.';

-- ---------------------------------------------------------------------
-- 2. Funciones auxiliares (SECURITY DEFINER para evitar recursión en RLS)
-- ---------------------------------------------------------------------
create or replace function public.current_email()
returns citext language sql stable as $$
  select nullif(auth.jwt() ->> 'email', '')::citext
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.authorized_users
    where email = public.current_email() and is_active
  )
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.authorized_users
    where email = public.current_email() and is_active and role = 'admin'
  )
$$;

-- Comprobación previa al registro/login (solo responde sí/no; no expone datos).
create or replace function public.is_email_authorized(p_email text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.authorized_users
    where email = lower(trim(p_email))::citext and is_active
  )
$$;

grant execute on function public.is_email_authorized(text) to anon, authenticated;
grant execute on function public.is_active_user() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------
-- 3. Bloqueo de registro en el servidor: nadie fuera de la lista blanca
--    puede crear una cuenta, aunque llame directamente a la API de Auth.
-- ---------------------------------------------------------------------
create or replace function public.enforce_whitelist_on_signup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.authorized_users
    where email = lower(new.email)::citext and is_active
  ) then
    raise exception 'El correo % no está autorizado por el administrador.', new.email
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_whitelist on auth.users;
create trigger trg_enforce_whitelist
  before insert on auth.users
  for each row execute function public.enforce_whitelist_on_signup();

-- ---------------------------------------------------------------------
-- 4. Registro de uso diario (cuotas)
-- ---------------------------------------------------------------------
create table if not exists public.usage_logs (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  action_type text not null check (action_type in ('lesson', 'translator', 'challenge', 'storage_upload')),
  usage_date  date not null default (now() at time zone 'America/Lima')::date,
  count       integer not null default 0 check (count >= 0),
  unique (user_id, action_type, usage_date)
);

create index if not exists usage_logs_user_date_idx on public.usage_logs (user_id, usage_date);

-- Proporción del daily_limit que corresponde a cada acción (editable por admin).
-- Con daily_limit = 15: 15 traducciones, 10 lecciones, 10 retos, 5 subidas.
create table if not exists public.quota_rules (
  action_type text primary key check (action_type in ('lesson', 'translator', 'challenge', 'storage_upload')),
  ratio       numeric(5, 2) not null check (ratio > 0)
);

insert into public.quota_rules (action_type, ratio) values
  ('translator', 1.00),
  ('lesson', 0.67),
  ('challenge', 0.67),
  ('storage_upload', 0.34)
on conflict (action_type) do nothing;

-- Límite efectivo de una acción para el usuario actual (null = ilimitado).
create or replace function public.action_limit(p_action text)
returns integer language sql stable security definer set search_path = public as $$
  select case
    when au.role = 'admin' then null
    else greatest(1, round(au.daily_limit * coalesce(qr.ratio, 1)))::int
  end
  from public.authorized_users au
  left join public.quota_rules qr on qr.action_type = p_action
  where au.email = public.current_email() and au.is_active
$$;

-- Estado de cuota de todas las acciones para hoy.
create or replace function public.get_quota_status()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'America/Lima')::date;
  v_result jsonb := '{}'::jsonb;
  v_action text;
  v_used int;
  v_limit int;
begin
  if not public.is_active_user() then
    raise exception 'Usuario no autorizado' using errcode = '42501';
  end if;
  foreach v_action in array array['lesson', 'translator', 'challenge', 'storage_upload'] loop
    select coalesce(sum(count), 0) into v_used from public.usage_logs
      where user_id = auth.uid() and action_type = v_action and usage_date = v_today;
    v_limit := public.action_limit(v_action);
    v_result := v_result || jsonb_build_object(v_action, jsonb_build_object(
      'used', v_used,
      'limit', v_limit,
      'remaining', case when v_limit is null then null else greatest(v_limit - v_used, 0) end,
      'unlimited', v_limit is null
    ));
  end loop;
  return v_result;
end;
$$;

-- Consume 1 unidad de cuota de forma atómica. Devuelve el nuevo estado de la acción.
create or replace function public.consume_quota(p_action text, p_amount int default 1)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'America/Lima')::date;
  v_limit int;
  v_used int;
begin
  if not public.is_active_user() then
    raise exception 'Usuario no autorizado' using errcode = '42501';
  end if;
  if p_action not in ('lesson', 'translator', 'challenge', 'storage_upload') then
    raise exception 'Acción desconocida: %', p_action;
  end if;
  if p_amount < 1 then
    raise exception 'Cantidad inválida';
  end if;

  v_limit := public.action_limit(p_action);

  insert into public.usage_logs (user_id, action_type, usage_date, count)
  values (auth.uid(), p_action, v_today, 0)
  on conflict (user_id, action_type, usage_date) do nothing;

  -- bloqueo de fila para evitar condiciones de carrera entre dispositivos
  select count into v_used from public.usage_logs
    where user_id = auth.uid() and action_type = p_action and usage_date = v_today
    for update;

  if v_limit is not null and v_used + p_amount > v_limit then
    return jsonb_build_object('allowed', false, 'used', v_used, 'limit', v_limit,
                              'remaining', greatest(v_limit - v_used, 0), 'unlimited', false);
  end if;

  update public.usage_logs set count = count + p_amount
    where user_id = auth.uid() and action_type = p_action and usage_date = v_today;

  return jsonb_build_object('allowed', true, 'used', v_used + p_amount, 'limit', v_limit,
    'remaining', case when v_limit is null then null else v_limit - v_used - p_amount end,
    'unlimited', v_limit is null);
end;
$$;

grant execute on function public.get_quota_status() to authenticated;
grant execute on function public.consume_quota(text, int) to authenticated;
grant execute on function public.action_limit(text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Progreso sincronizado entre dispositivos
-- ---------------------------------------------------------------------
create table if not exists public.user_progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 6. Archivos del usuario (metadatos de objetos en Storage)
-- ---------------------------------------------------------------------
create table if not exists public.user_files (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  bucket_path text not null unique,
  file_name   text not null,
  mime_type   text,
  size_bytes  bigint,
  kind        text not null default 'translation'
              check (kind in ('translation', 'audio', 'guide', 'avatar')),
  created_at  timestamptz not null default now()
);

create index if not exists user_files_user_idx on public.user_files (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------
alter table public.authorized_users enable row level security;
alter table public.usage_logs       enable row level security;
alter table public.quota_rules      enable row level security;
alter table public.user_progress    enable row level security;
alter table public.user_files       enable row level security;

-- authorized_users: cada uno ve su fila; el admin gestiona todo.
drop policy if exists "au_select_own_or_admin" on public.authorized_users;
create policy "au_select_own_or_admin" on public.authorized_users
  for select to authenticated
  using (email = public.current_email() or public.is_admin());

drop policy if exists "au_admin_insert" on public.authorized_users;
create policy "au_admin_insert" on public.authorized_users
  for insert to authenticated with check (public.is_admin());

drop policy if exists "au_admin_update" on public.authorized_users;
create policy "au_admin_update" on public.authorized_users
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "au_admin_delete" on public.authorized_users;
create policy "au_admin_delete" on public.authorized_users
  for delete to authenticated using (public.is_admin());

-- usage_logs: solo lectura propia (las escrituras pasan por consume_quota).
drop policy if exists "usage_select_own" on public.usage_logs;
create policy "usage_select_own" on public.usage_logs
  for select to authenticated
  using ((user_id = auth.uid() and public.is_active_user()) or public.is_admin());

-- quota_rules: lectura para usuarios activos, edición solo admin.
drop policy if exists "qr_select" on public.quota_rules;
create policy "qr_select" on public.quota_rules
  for select to authenticated using (public.is_active_user());

drop policy if exists "qr_admin_write" on public.quota_rules;
create policy "qr_admin_write" on public.quota_rules
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- user_progress: dueño activo.
drop policy if exists "progress_owner" on public.user_progress;
create policy "progress_owner" on public.user_progress
  for all to authenticated
  using (user_id = auth.uid() and public.is_active_user())
  with check (user_id = auth.uid() and public.is_active_user());

-- user_files: dueño activo; el admin puede leer.
drop policy if exists "files_owner_rw" on public.user_files;
create policy "files_owner_rw" on public.user_files
  for all to authenticated
  using (user_id = auth.uid() and public.is_active_user())
  with check (user_id = auth.uid() and public.is_active_user());

drop policy if exists "files_admin_read" on public.user_files;
create policy "files_admin_read" on public.user_files
  for select to authenticated using (public.is_admin());

-- Permisos de tabla explícitos: los proyectos nuevos de Supabase ya no los
-- conceden automáticamente al rol authenticated. RLS sigue filtrando las filas.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.authorized_users, public.quota_rules, public.user_progress, public.user_files
  to authenticated;
grant select on public.usage_logs to authenticated;
grant usage on all sequences in schema public to authenticated;

-- Los usuarios no pueden escribir usage_logs directamente.
revoke insert, update, delete on public.usage_logs from anon, authenticated;

-- ---------------------------------------------------------------------
-- 8. Storage: bucket privado braille-resources
--    Estructura:  public/...           → recursos comunes (audios, guías PDF/BRF)
--                 <user_id>/...        → archivos de cada usuario (traducciones, avatar)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'braille-resources', 'braille-resources', false, 10485760,
  array['audio/mpeg', 'audio/mp4', 'audio/wav', 'application/pdf', 'text/plain',
        'application/octet-stream', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "br_read_public_folder" on storage.objects;
create policy "br_read_public_folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'braille-resources' and (storage.foldername(name))[1] = 'public'
         and public.is_active_user());

drop policy if exists "br_owner_select" on storage.objects;
create policy "br_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'braille-resources'
         and (storage.foldername(name))[1] = auth.uid()::text
         and public.is_active_user());

drop policy if exists "br_owner_insert" on storage.objects;
create policy "br_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'braille-resources'
              and (storage.foldername(name))[1] = auth.uid()::text
              and public.is_active_user());

drop policy if exists "br_owner_update" on storage.objects;
create policy "br_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'braille-resources'
         and (storage.foldername(name))[1] = auth.uid()::text
         and public.is_active_user());

drop policy if exists "br_owner_delete" on storage.objects;
create policy "br_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'braille-resources'
         and (storage.foldername(name))[1] = auth.uid()::text
         and public.is_active_user());

drop policy if exists "br_admin_all" on storage.objects;
create policy "br_admin_all" on storage.objects
  for all to authenticated
  using (bucket_id = 'braille-resources' and public.is_admin())
  with check (bucket_id = 'braille-resources' and public.is_admin());

-- ---------------------------------------------------------------------
-- 9. Primer administrador (CAMBIA el correo antes de ejecutar)
-- ---------------------------------------------------------------------
-- insert into public.authorized_users (email, full_name, role, daily_limit)
-- values ('tu-correo@ejemplo.com', 'Administrador', 'admin', 9999)
-- on conflict (email) do update set role = 'admin', is_active = true;
