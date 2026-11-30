// gestionar-correo: redacta BORRADORES y mueve correos a la PAPELERA de Gmail (recuperable 30 días). La llama la app con la sesión de Luisa.
// verify_jwt = true: Supabase exige una sesión válida; además aquí se comprueba que la cuenta sea de ese usuario y haya dado el permiso.
// Esta función NO envía correos (no existe aquí ninguna llamada a `send`) y NO borra para siempre (ningún `delete`): solo `drafts.create` y `messages.trash`.
// Los correos a la papelera se identifican por el id de `correos_recientes` del propio usuario; el id de Gmail sale de la base, no del navegador.
// Nunca escribe tokens ni contenido de correos en los registros ni en las respuestas.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { validarBorrador, validarPapelera, mimeBorrador, cuentaConGestion } from './correo.js';

const GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me';

// El navegador llama a esta función desde la app: responde al permiso previo (CORS). La seguridad está en la sesión (verify_jwt) y en las comprobaciones de abajo, no en el origen.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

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

  let cuerpo: any;
  try { cuerpo = await req.json(); } catch { return json({ error: 'solicitud' }, 400); }

  // Token de acceso de una cuenta del usuario que tenga el permiso.
  async function accesoDeCuenta(cuentaId: string): Promise<{ token?: string; error?: string; status?: number }> {
    const { data: cuenta } = await admin.from('google_cuentas').select('id,estado,scopes').eq('id', cuentaId).eq('user_id', userId).maybeSingle();
    if (!cuenta) return { error: 'cuenta', status: 403 };
    if (!cuentaConGestion(cuenta)) return { error: 'sin_permiso_gestionar', status: 403 };
    const { data: refresh } = await admin.rpc('google_leer_token', { p_cuenta_id: cuenta.id });
    const acceso = refresh ? await accesoDesde(refresh) : { error: 'sin_token' };
    return acceso.token ? { token: acceso.token } : { error: 'cuenta', status: 502 };
  }

  // 2) Borrador: se guarda en Gmail, nunca se envía.
  if (cuerpo?.accion === 'borrador') {
    const v = validarBorrador(cuerpo);
    if (!v.ok) return json({ error: v.error }, 400);
    const cuentaId = String(cuerpo?.cuenta_id ?? '');
    if (!cuentaId) return json({ error: 'cuenta' }, 400);
    const a = await accesoDeCuenta(cuentaId);
    if (!a.token) return json({ error: a.error }, a.status ?? 502);
    const res = await fetch(`${GMAIL}/drafts`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${a.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { raw: mimeBorrador(v.borrador) } }),
    });
    if (res.status === 401 || res.status === 403) return json({ error: 'sin_permiso_gestionar' }, 403);
    if (!res.ok) return json({ error: 'google' }, 502);
    const creado = await res.json();
    return json({ ok: true, id: creado?.id ?? null });
  }

  // 3) Papelera: solo correos de `correos_recientes` de este usuario; se mueven a la papelera (recuperable), no se borran para siempre.
  if (cuerpo?.accion === 'papelera') {
    const v = validarPapelera(cuerpo?.ids);
    if (!v.ok) return json({ error: v.error }, 400);
    const { data: filas } = await admin.from('correos_recientes').select('id,mensaje_id,cuenta_id').eq('user_id', userId).in('id', v.ids);
    if (!filas?.length) return json({ error: 'ids' }, 404);
    const porCuenta = new Map<string, any[]>();
    for (const f of filas) porCuenta.set(f.cuenta_id, [...(porCuenta.get(f.cuenta_id) ?? []), f]);
    let movidos = 0, fallaron = 0;
    const listos: string[] = [];
    for (const [cuentaId, lista] of porCuenta) {
      const a = await accesoDeCuenta(cuentaId);
      if (!a.token) { fallaron += lista.length; continue; }
      for (const f of lista) {
        const res = await fetch(`${GMAIL}/messages/${encodeURIComponent(f.mensaje_id)}/trash`, { method: 'POST', headers: { Authorization: `Bearer ${a.token}` } });
        if (res.ok || res.status === 404) { movidos++; listos.push(f.id); } else fallaron++;
      }
    }
    // Que Home deje de mostrarlos ya (la próxima sincronización lo confirma). Si esto falla, los correos igual quedaron en la papelera.
    if (listos.length) { try { await admin.from('correos_recientes').delete().eq('user_id', userId).in('id', listos); } catch { /* la sincronización lo corrige */ } }
    if (!movidos && fallaron) return json({ error: 'sin_permiso_gestionar', movidos, fallaron }, 403);
    return json({ ok: true, movidos, fallaron });
  }

  return json({ error: 'solicitud' }, 400);
});
