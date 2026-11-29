-- ============================================================================
-- GMAIL v2 · quitar la tabla antigua `correos_hoy`
-- APLICADA el 2026-11-29 (autorizada por Luisa). Probada antes en seco (borrar y revertir, todo deshecho). Verificada: 40 tablas (-1), 41 políticas (-1),
-- `correos_recientes` y sus 3 tablas con RLS intactas.
-- Por qué: nada la escribe ni la lee (Home usa `correos_recientes`), estaba vacía y tenía permisos abiertos para anon y authenticated.
-- Verificado antes de borrar: 0 filas, ninguna vista ni llave foránea depende de ella. Reversión: quitar_correos_hoy_reversion.sql.
-- La migración se detiene si la tabla ya tiene filas: nunca borra datos.
-- ============================================================================
begin;

do $$
begin
  if exists (select 1 from public.correos_hoy limit 1) then
    raise exception 'correos_hoy_con_datos: no se borra una tabla con filas';
  end if;
end
$$;

drop table public.correos_hoy;

commit;
