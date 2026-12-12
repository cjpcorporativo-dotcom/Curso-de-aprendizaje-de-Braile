-- Pruebas locales de RLS, lista blanca y cuotas. NO ejecutar en producción.
-- Uso: psql -f 00_supabase_stub.sql && psql -f ../schema.sql && psql -f 10_rls_quota_test.sql
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
insert into public.authorized_users (email, full_name, role, daily_limit) values
  ('admin@x.com','Admin','admin',9999), ('ana@x.com','Ana','student',15), ('off@x.com','Off','student',15);
update public.authorized_users set is_active=false where email='off@x.com';
-- 1) registro bloqueado para correos no autorizados
do $$ begin
  begin insert into auth.users(email) values ('intruso@x.com'); raise exception 'FALLO: intruso registrado';
  exception when sqlstate 'P0001' then raise notice 'OK registro bloqueado: %', sqlerrm; end;
  begin insert into auth.users(email) values ('off@x.com'); raise exception 'FALLO: inactivo registrado';
  exception when sqlstate 'P0001' then raise notice 'OK inactivo bloqueado'; end;
end $$;
insert into auth.users(id,email) values ('11111111-1111-1111-1111-111111111111','ana@x.com'), ('22222222-2222-2222-2222-222222222222','admin@x.com');
select 'OK is_email_authorized ana=' || public.is_email_authorized('ANA@x.com ') || ' intruso=' || public.is_email_authorized('intruso@x.com');
-- 2) como Ana (estudiante): cuota de lecciones = round(15*0.67)=10
set role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-1111-1111-111111111111","email":"ana@x.com"}', false);
select 'filas visibles authorized_users (Ana) = ' || count(*) from public.authorized_users;
do $$ declare r jsonb; i int; begin
  for i in 1..10 loop r := public.consume_quota('lesson'); end loop;
  raise notice 'OK tras 10 lecciones: %', r;
  r := public.consume_quota('lesson');
  if (r->>'allowed')::boolean then raise exception 'FALLO: superó el límite'; end if;
  raise notice 'OK lección 11 bloqueada: %', r;
end $$;
select 'status translator: ' || (public.get_quota_status()->'translator')::text;
do $$ begin
  begin insert into public.usage_logs(user_id, action_type, count) values (auth.uid(), 'lesson', -5); raise exception 'FALLO: escritura directa permitida';
  exception when insufficient_privilege then raise notice 'OK escritura directa en usage_logs denegada'; end;
  begin insert into public.authorized_users(email) values ('hack@x.com'); raise exception 'FALLO: estudiante añadió usuario';
  exception when insufficient_privilege then raise notice 'OK estudiante no puede autorizar correos (RLS)'; end;
end $$;
insert into public.user_progress(user_id, data) values (auth.uid(), '{"xp":10}');
select 'OK progreso propio guardado';
-- 3) como admin
select set_config('request.jwt.claims','{"sub":"22222222-2222-2222-2222-222222222222","email":"admin@x.com"}', false);
select 'filas visibles authorized_users (admin) = ' || count(*) from public.authorized_users;
select 'admin ve progreso ajeno = ' || count(*) from public.user_progress;
select 'admin cuota ilimitada: ' || (public.consume_quota('translator'))::text;
insert into public.authorized_users(email, role) values ('nuevo@x.com','teacher');
select 'OK admin autorizó nuevo@x.com';
reset role;
