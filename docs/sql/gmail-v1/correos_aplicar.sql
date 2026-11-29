-- ============================================================================
-- GMAIL v1 · aplicar (correos para revisar, solo lectura)
-- APLICADA el 2026-11-29 (autorizada por Luisa). Verificada: 41 tablas (+3), 42 políticas (+3), RLS en las 3, 3 funciones solo para service_role,
-- anon sin permisos y authenticated solo SELECT; sin avisos de seguridad nuevos. La tabla antigua `correos_hoy` no se toca.
-- Es aditiva: no toca tablas, columnas ni políticas existentes. No contiene correos, ids de cuentas ni secretos (el repositorio es público):
-- las reglas de `correos_fuente` se siembran aparte, con un INSERT que no se guarda en el repositorio.
-- Qué se guarda por correo: remitente (nombre y dirección), asunto y un fragmento corto, fecha y frente. NUNCA el cuerpo ni los adjuntos.
-- El navegador solo LEE estas tablas; las escribe la función de sincronización (rol de servicio) y todo lo de más de 7 días se borra.
-- ============================================================================
begin;

-- 1) Reglas: de qué cuenta viene cada correo y a qué frente pertenece.
--    Una regla con `etiqueta` nula es el frente por defecto de la cuenta; una con etiqueta (nombre de la etiqueta de Gmail) la gana.
create table public.correos_fuente (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cuenta_id uuid not null references public.google_cuentas (id) on delete cascade,
  etiqueta  text check (etiqueta is null or length(btrim(etiqueta)) between 1 and 100),
  frente_id text not null check (frente_id in ('tanku', 'ticketcode', 'personal', 'salud', 'familia', 'otros')),
  creado_en timestamptz not null default now()
);
create unique index correos_fuente_uidx on public.correos_fuente (user_id, cuenta_id, coalesce(lower(btrim(etiqueta)), ''));
alter table public.correos_fuente enable row level security;
create policy "propios_lectura" on public.correos_fuente for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.correos_fuente from anon, authenticated;
grant select on public.correos_fuente to authenticated;

-- 2) Estado de la última sincronización de cada cuenta (para decir la verdad en Home: «sincronizado hace…», «con error»).
create table public.correos_estado (
  cuenta_id             uuid primary key references public.google_cuentas (id) on delete cascade,
  user_id               uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ultima_sincronizacion timestamptz,
  ultimo_error          text
);
alter table public.correos_estado enable row level security;
create policy "propios_lectura" on public.correos_estado for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.correos_estado from anon, authenticated;
grant select on public.correos_estado to authenticated;

-- 3) Correos no leídos de la bandeja de entrada de los últimos 7 días.
create table public.correos_recientes (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cuenta_id         uuid not null references public.google_cuentas (id) on delete cascade,
  mensaje_id        text not null check (length(btrim(mensaje_id)) > 0),
  hilo_id           text,
  remitente_nombre  text check (length(remitente_nombre) <= 120),
  remitente_correo  text check (length(remitente_correo) <= 200),
  asunto            text not null default '(sin asunto)' check (length(asunto) <= 200),
  fragmento         text check (length(fragmento) <= 200),
  recibido_en       timestamptz not null,
  frente_id         text check (frente_id in ('tanku', 'ticketcode', 'personal', 'salud', 'familia', 'otros')),
  sincronizado_en   timestamptz not null default now(),
  unique (user_id, cuenta_id, mensaje_id)
);
create index correos_recientes_orden_idx on public.correos_recientes (user_id, recibido_en desc);
alter table public.correos_recientes enable row level security;
create policy "propios_lectura" on public.correos_recientes for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.correos_recientes from anon, authenticated;
grant select on public.correos_recientes to authenticated;

-- 4) Reemplazar, de forma atómica, los correos de una cuenta (los que ya se leyeron o archivaron en Gmail desaparecen).
--    Solo acepta lo que cabe en las columnas (recorta) y descarta lo de más de 7 días. Devuelve cuántos guardó.
create or replace function public.correos_reemplazar(p_user_id uuid, p_cuenta_id uuid, p_filas jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' then
    raise exception 'filas_invalidas';
  end if;
  if not exists (select 1 from public.google_cuentas where id = p_cuenta_id and user_id = p_user_id) then
    raise exception 'cuenta_ajena';
  end if;
  delete from public.correos_recientes where user_id = p_user_id and cuenta_id = p_cuenta_id;
  insert into public.correos_recientes (user_id, cuenta_id, mensaje_id, hilo_id, remitente_nombre, remitente_correo, asunto, fragmento, recibido_en, frente_id, sincronizado_en)
  select p_user_id, p_cuenta_id, f ->> 'mensaje_id', nullif(f ->> 'hilo_id', ''),
         left(nullif(btrim(f ->> 'remitente_nombre'), ''), 120), left(nullif(btrim(f ->> 'remitente_correo'), ''), 200),
         left(coalesce(nullif(btrim(f ->> 'asunto'), ''), '(sin asunto)'), 200), left(nullif(btrim(f ->> 'fragmento'), ''), 200),
         (f ->> 'recibido_en')::timestamptz, nullif(f ->> 'frente_id', ''), now()
    from jsonb_array_elements(p_filas) as f
   where nullif(f ->> 'mensaje_id', '') is not null and nullif(f ->> 'recibido_en', '') is not null
     and (f ->> 'recibido_en')::timestamptz > now() - interval '8 days'
  on conflict (user_id, cuenta_id, mensaje_id) do nothing;
  get diagnostics n = row_count;
  insert into public.correos_estado (cuenta_id, user_id, ultima_sincronizacion, ultimo_error)
  values (p_cuenta_id, p_user_id, now(), null)
  on conflict (cuenta_id) do update set ultima_sincronizacion = now(), ultimo_error = null;
  return n;
end;
$$;
revoke execute on function public.correos_reemplazar(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.correos_reemplazar(uuid, uuid, jsonb) to service_role;

-- 5) Anotar un error de sincronización de correos en una cuenta (sin tocar sus correos).
create or replace function public.correos_error(p_user_id uuid, p_cuenta_id uuid, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.correos_estado (cuenta_id, user_id, ultimo_error)
  select p_cuenta_id, p_user_id, left(coalesce(p_error, 'error'), 300)
   where exists (select 1 from public.google_cuentas where id = p_cuenta_id and user_id = p_user_id)
  on conflict (cuenta_id) do update set ultimo_error = left(coalesce(p_error, 'error'), 300)
$$;
revoke execute on function public.correos_error(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.correos_error(uuid, uuid, text) to service_role;

-- 6) Limpieza: nada de más de 8 días se queda guardado (la usa la propia sincronización).
create or replace function public.correos_limpiar()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.correos_recientes where recibido_en < now() - interval '8 days';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.correos_limpiar() from public, anon, authenticated;
grant execute on function public.correos_limpiar() to service_role;

commit;
