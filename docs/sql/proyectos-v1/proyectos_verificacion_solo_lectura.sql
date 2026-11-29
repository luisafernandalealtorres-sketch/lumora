-- ============================================================================
-- PROYECTOS v1 · verificación (solo lectura)
-- Para correr ANTES (esperado: false/0) y DESPUÉS de aplicar (esperado: los valores indicados).
-- ============================================================================
select
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'frentes' and column_name = 'archivado') as columna_archivado, -- true
  to_regclass('public.propietario') is not null                                                                                     as tabla_propietario,  -- true
  (select count(*) from public.frentes)                                                                                              as frentes,            -- 10 (más los que crees)
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'frentes')                                           as politicas_frentes,  -- 3
  (select count(*) from pg_tables where schemaname = 'public')                                                                       as tablas_public,      -- baseline + 1
  (select count(*) from pg_policies where schemaname = 'public')                                                                     as politicas_public;   -- baseline + 3

-- Permisos de frentes: authenticated con SELECT y UPDATE/INSERT solo de columnas; anon sin nada; nadie con DELETE/TRUNCATE.
select grantee, privilege_type from information_schema.role_table_grants
 where table_schema = 'public' and table_name = 'frentes' and grantee in ('anon', 'authenticated') order by 1, 2;
select grantee, privilege_type, column_name from information_schema.column_privileges
 where table_schema = 'public' and table_name = 'frentes' and grantee in ('anon', 'authenticated') and privilege_type in ('UPDATE', 'INSERT') order by 1, 2, 3;
