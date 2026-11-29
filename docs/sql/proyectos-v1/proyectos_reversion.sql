-- ============================================================================
-- PROYECTOS v1 · reversión
-- NO se ha ejecutado. Requiere autorización expresa.
-- Antes de ejecutarla: los proyectos creados desde la app (si los hay) deben quedar sin datos asociados, porque se borran.
-- Deja `frentes` como estaba: lectura para authenticated con su política original (y los permisos abiertos de antes).
-- ============================================================================
begin;
drop policy if exists "propietario_crea" on public.frentes;
drop policy if exists "propietario_actualiza" on public.frentes;

-- Proyectos creados desde la app (slug que no era de los 10 originales). Si tienen datos asociados, esto falla a propósito.
delete from public.frentes
 where slug not in ('ticketcode-eventos', 'ticketcode-eve', 'tanku', 'hama', 'crochet', 'jardin', 'salud-abuela', 'hogar', 'personal', 'salud');

drop index if exists public.frentes_nombre_uidx;
alter table public.frentes drop constraint if exists frentes_nombre_largo;
alter table public.frentes drop constraint if exists frentes_slug_formato;
alter table public.frentes drop column if exists archivado;

drop table if exists public.propietario;

grant select, insert, update, delete, references, trigger, truncate on public.frentes to anon, authenticated;
commit;
