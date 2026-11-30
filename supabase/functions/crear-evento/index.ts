// crear-evento: crea UN evento en un calendario de Google (escritura limitada a events.insert). La llama la app con la sesión de Luisa.
// verify_jwt = true: Supabase exige una sesión válida; además aquí se comprueba que el calendario sea de ese usuario y que su cuenta haya
// dado el permiso de agendar. Sin invitados ni avisos por correo (sendUpdates=none). No mueve ni borra nada.
// Nunca escribe tokens en los registros ni en las respuestas.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { validarEvento, cuerpoGoogle, SCOPE_AGENDAR } from './evento.js';

const ZONA = 'America/Bogota';

// El navegador llama a esta función desde la app: responde al permiso previo (CORS). La seguridad está en la sesión (verify_jwt) y en las comprobaciones de abajo, no en el origen.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

const fechaBogota = (d: Date): string => d.toLocaleDateString('en-CA', { timeZone: ZONA });
const horaBogota = (d: Date): string => d.toLocaleTimeString('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false });

async function accesoDesde(refreshToken: string): Promise<{ token?: string; error?: string }> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: Deno.env.get('GOOGLE_SYNC_CLIENT_ID')!,
      client_secret: Deno.env.get('GOOGLE_SYNC_CLIENT_SECRET')!,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (res.ok) return { token: (await res.json()).access_token };
  let motivo = `http_${res.status}`;
  try { motivo = (await res.json()).error ?? motivo; } catch { /* sin cuerpo */ }
  return { error: motivo };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ error: 'metodo_no_permitido' }, 405);
  if (!Deno.env.get('GOOGLE_SYNC_CLIENT_ID') || !Deno.env.get('GOOGLE_SYNC_CLIENT_SECRET')) return json({ error: 'sin_configurar' }, 500);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  // 1) Quién llama: la sesión de la app.
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: sesion } = await admin.auth.getUser(jwt);
  const userId = sesion?.user?.id;
  if (!userId) return json({ error: 'sin_sesion' }, 401);

  // 2) Qué pide: se valida igual que en la pantalla.
  let cuerpo: any;
  try { cuerpo = await req.json(); } catch { return json({ error: 'solicitud' }, 400); }
  const ahora = new Date();
  const v = validarEvento({ ...cuerpo, ahora: horaBogota(ahora) }, { hoy: fechaBogota(ahora) });
  if (!v.ok) return json({ error: v.error }, 400);
  const calendarioId = String(cuerpo?.calendario_id ?? '');
  if (!calendarioId) return json({ error: 'calendario' }, 400);

  // 3) El calendario es suyo y su cuenta dio el permiso de agendar.
  const { data: fuente } = await admin.from('calendarios_fuente').select('calendario_id,frente_id,estado,cuenta_id')
    .eq('user_id', userId).eq('calendario_id', calendarioId).maybeSingle();
  if (!fuente || fuente.estado !== 'activa' || !fuente.cuenta_id) return json({ error: 'calendario' }, 403);
  const { data: cuenta } = await admin.from('google_cuentas').select('id,estado,scopes').eq('id', fuente.cuenta_id).eq('user_id', userId).maybeSingle();
  if (!cuenta || cuenta.estado !== 'activa' || !Array.isArray(cuenta.scopes) || !cuenta.scopes.includes(SCOPE_AGENDAR)) return json({ error: 'sin_permiso_agendar' }, 403);

  // 4) Crear el evento (solo insert, sin invitados ni avisos).
  const { data: refresh } = await admin.rpc('google_leer_token', { p_cuenta_id: cuenta.id });
  const acceso = refresh ? await accesoDesde(refresh) : { error: 'sin_token' };
  if (!acceso.token) return json({ error: 'cuenta' }, 502);
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarioId)}/events?sendUpdates=none`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${acceso.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpoGoogle(v.evento)),
  });
  if (res.status === 403 || res.status === 401) return json({ error: 'sin_permiso_agendar' }, 403);
  if (!res.ok) return json({ error: `google_${res.status}` }, 502);
  const creado = await res.json();

  // 5) Mostrarlo ya en Home (la próxima sincronización lo reemplaza sin duplicarlo). Si esto falla, el evento igual quedó en Google.
  try {
    const e = v.evento;
    const inicio = e.todo_el_dia ? `${e.fecha}T00:00:00-05:00` : creado?.start?.dateTime ?? `${e.fecha}T${e.hora}:00-05:00`;
    const fin = e.todo_el_dia ? null : creado?.end?.dateTime ?? null;
    await admin.from('agenda_hoy').insert({
      user_id: userId, fecha: e.fecha, inicio, fin, titulo: e.titulo, detalle: e.descripcion, calendario_id: calendarioId,
      frente_id: fuente.frente_id ?? null, origen_id: String(creado?.id ?? ''), sincronizado_en: new Date().toISOString(),
    });
  } catch { /* la sincronización lo traerá */ }

  return json({ ok: true, id: creado?.id ?? null, fecha: v.evento.fecha });
});
