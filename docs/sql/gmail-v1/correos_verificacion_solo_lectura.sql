-- ============================================================================
-- GMAIL v1 · verificación (solo lectura)
-- Para correr ANTES (esperado: false/0) y DESPUÉS de aplicar (esperado: los valores indicados).
-- ============================================================================
select
  to_regclass('public.correos_fuente') is not null    as fuente,      -- true
  to_regclass('public.correos_estado') is not null    as estado,      -- true
  to_regclass('public.correos_recientes') is not null as recientes,   -- true
  (select count(*) from pg_class where oid in (to_regclass('public.correos_fuente'), to_regclass('public.correos_estado'), to_regclass('public.correos_recientes')) and relrowsecurity) as con_rls, -- 3
  (select count(*) from pg_policies where schemaname = 'public' and tablename in ('correos_fuente', 'correos_estado', 'correos_recientes')) as politicas_correos, -- 3
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('correos_reemplazar', 'correos_error', 'correos_limpiar')) as funciones, -- 3
  (select count(*) from pg_tables where schemaname = 'public')    as tablas_public,    -- baseline + 3
  (select count(*) from pg_policies where schemaname = 'public')  as politicas_public; -- baseline + 3

-- Permisos de tablas: authenticated solo SELECT; anon nada.
select table_name, grantee, privilege_type from information_schema.role_table_grants
 where table_schema = 'public' and table_name in ('correos_fuente', 'correos_estado', 'correos_recientes') and grantee in ('anon', 'authenticated') order by 1, 2, 3;

-- Quién ejecuta las funciones: solo service_role (anon y authenticated deben dar false).
select p.proname, has_function_privilege('anon', p.oid, 'EXECUTE') as anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('correos_reemplazar', 'correos_error', 'correos_limpiar') order by 1;
