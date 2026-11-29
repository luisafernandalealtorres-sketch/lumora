-- ============================================================================
-- PROYECTOS v1 · «Mis proyectos»: renombrar, crear y archivar frentes desde la app
-- APLICADA el 2026-11-29 (autorizada por Luisa). Probada antes en seco. Verificada: 41 tablas (+1), 44 políticas (+3), 10 proyectos intactos y sin archivar,
-- 1 propietario, anon sin permisos, authenticated con SELECT y solo UPDATE(nombre, archivado) / INSERT(slug, nombre, grupo, orden); sin avisos de seguridad nuevos.
-- Es aditiva y no cambia ningún slug ni dato existente. No contiene correos ni secretos (el repositorio es público):
-- el propietario se toma de la base (el primer usuario creado), no del código.
-- Cambios:
--   1) `archivado` en frentes: un proyecto archivado deja de ofrecerse en los selectores, pero sus datos siguen intactos.
--   2) `propietario`: quién puede cambiar los proyectos (hoy, la única persona que usa la app).
--   3) Permisos: antes `anon` y `authenticated` tenían todos los permisos de escritura sobre `frentes` (los frenaba solo la seguridad por filas).
--      Ahora: lectura para authenticated; el propietario puede cambiar el nombre y el archivado, y crear; nadie puede borrar ni cambiar el slug o el grupo.
-- ============================================================================
begin;

alter table public.frentes add column archivado boolean not null default false;

-- Un nombre no se repite (sin distinguir mayúsculas ni espacios de más) y tiene un largo razonable.
alter table public.frentes add constraint frentes_nombre_largo check (length(btrim(nombre)) between 2 and 60);
create unique index frentes_nombre_uidx on public.frentes (lower(btrim(nombre)));
-- Un slug nuevo solo lleva minúsculas, números y guiones (los que ya existen cumplen).
alter table public.frentes add constraint frentes_slug_formato check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Quién puede administrar los proyectos. Se siembra con el primer usuario creado (la persona dueña de la app).
create table public.propietario (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.propietario enable row level security;
create policy "propio_lectura" on public.propietario for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.propietario from anon, authenticated;
grant select on public.propietario to authenticated;
insert into public.propietario (user_id) select id from auth.users order by created_at limit 1;

-- Permisos de frentes: lectura para todos los usuarios con sesión; escritura solo del propietario y solo en lo permitido.
revoke all on public.frentes from anon, authenticated;
grant select on public.frentes to authenticated;
grant update (nombre, archivado) on public.frentes to authenticated;
grant insert (slug, nombre, grupo, orden) on public.frentes to authenticated;

create policy "propietario_actualiza" on public.frentes
  for update to authenticated
  using (exists (select 1 from public.propietario p where p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.propietario p where p.user_id = (select auth.uid())));
create policy "propietario_crea" on public.frentes
  for insert to authenticated
  with check (exists (select 1 from public.propietario p where p.user_id = (select auth.uid())));

commit;
