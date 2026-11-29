-- ============================================================================
-- GMAIL v1 · reversión de la programación (deja de sincronizar correos solos)
-- NO se ha ejecutado. Requiere autorización expresa. No toca los trabajos de la agenda ni desinstala extensiones.
-- Home mostrará los correos como «desactualizados» a las 14 horas.
-- ============================================================================
select cron.unschedule('sincronizar-correos-6am-bogota');
select cron.unschedule('sincronizar-correos-12pm-bogota');
select cron.unschedule('sincronizar-correos-5pm-bogota');
