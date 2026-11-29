-- ============================================================================
-- GMAIL v1 · programar la sincronización de correos (pg_cron + pg_net)
-- NO se ha aplicado en Supabase. Requiere autorización expresa, la migración correos_aplicar.sql ya aplicada y la función
-- `sincronizar-correos` desplegada. Usa el mismo secreto de la agenda (sync_agenda_secret), que se lee del Vault en cada corrida.
-- Horas de Bogotá (UTC-5), 5 minutos después de la agenda para no cruzarse con ella: 6:05 = 11:05 UTC, 12:05 = 17:05 UTC, 17:05 = 22:05 UTC.
-- ============================================================================
select cron.schedule('sincronizar-correos-6am-bogota', '5 11 * * *', $cmd$select net.http_post(
    url := 'https://kztoazvjfwzndeubghey.supabase.co/functions/v1/sincronizar-correos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_agenda_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 55000)$cmd$);
select cron.schedule('sincronizar-correos-12pm-bogota', '5 17 * * *', $cmd$select net.http_post(
    url := 'https://kztoazvjfwzndeubghey.supabase.co/functions/v1/sincronizar-correos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_agenda_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 55000)$cmd$);
select cron.schedule('sincronizar-correos-5pm-bogota', '5 22 * * *', $cmd$select net.http_post(
    url := 'https://kztoazvjfwzndeubghey.supabase.co/functions/v1/sincronizar-correos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_agenda_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 55000)$cmd$);

-- Verificación (solo lectura): deben verse 6 trabajos activos (3 de agenda y 3 de correos).
-- select jobname, schedule, active from cron.job order by jobname;
