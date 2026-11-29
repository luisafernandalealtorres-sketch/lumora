-- ============================================================================
-- GMAIL v2 · reversión: vuelve a crear `correos_hoy` como estaba (vacía)
-- NO se ha ejecutado. Recrea la estructura, el índice y la política «propios». Los permisos quedan solo para `authenticated`
-- con la seguridad por filas activa (sin acceso para anon), que es más estricto que el original abierto a anon.
-- ============================================================================
begin;

create table public.correos_hoy (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha     date not null,
  remitente text not null,
  asunto    text not null,
  resumen   text,
  etiqueta  text,
  urgente   boolean not null default false
);
create index correos_hoy_user_id_fecha_idx on public.correos_hoy (user_id, fecha);
alter table public.correos_hoy enable row level security;
create policy "propios" on public.correos_hoy
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.correos_hoy from anon, authenticated;
grant select, insert, update, delete on public.correos_hoy to authenticated;

commit;
