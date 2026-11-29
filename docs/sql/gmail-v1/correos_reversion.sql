-- ============================================================================
-- GMAIL v1 · reversión
-- Quita lo que creó correos_aplicar.sql. Borra los correos guardados (son una copia temporal; los originales siguen en Gmail).
-- Antes de ejecutarla, desactivar los trabajos de pg_cron de correos si ya existen (ver gmail-v1/cron_reversion.sql).
-- ============================================================================
begin;
drop function if exists public.correos_limpiar();
drop function if exists public.correos_error(uuid, uuid, text);
drop function if exists public.correos_reemplazar(uuid, uuid, jsonb);
drop table if exists public.correos_recientes;
drop table if exists public.correos_estado;
drop table if exists public.correos_fuente;
commit;
