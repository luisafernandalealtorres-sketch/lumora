// sincronizar-correos: lee de Gmail (SOLO LECTURA) los correos no leídos de la bandeja de entrada de las cuentas que dieron el permiso
// y los reemplaza en `correos_recientes`. La llama pg_cron a las 6:00, 12:00 y 17:00 (hora de Bogotá) con el mismo secreto de la agenda.
// verify_jwt = false: se autentica con el encabezado `x-sync-secret`, que se valida contra la base (nunca en el código).
// Guarda solo remitente, asunto, un fragmento corto y la fecha: nunca el cuerpo, adjuntos ni destinatarios. No escribe nada en Gmail.
// Sin registros (console): el contenido de los correos no debe quedar en ningún log.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { consultaGmail, normalizarCorreo, cuentaConCorreo, CABECERAS, MAX_CORREOS_POR_CUENTA } from './correos.js';

const GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me';

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
}

async function accesoDesde(refreshToken: string): Promise<{ token?: string; revocada?: boolean; error?: string }> {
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
  return { revocada: motivo === 'invalid_grant', error: motivo };
}

async function gmail(ruta: string, params: URLSearchParams, token: string): Promise<any> {
  const res = await fetch(`${GMAIL}/${ruta}?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`gmail_http_${res.status}`);
  return await res.json();
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'metodo_no_permitido' }, 405);
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  // Autenticación: el secreto compartido vive en el Vault; la base decide si coincide.
  const { data: autorizado } = await supabase.rpc('google_validar_sync', { p_valor: req.headers.get('x-sync-secret') ?? '' });
  if (autorizado !== true) return json({ error: 'no_autorizado' }, 401);

  if (!Deno.env.get('GOOGLE_SYNC_CLIENT_ID') || !Deno.env.get('GOOGLE_SYNC_CLIENT_SECRET')) return json({ error: 'sin_configurar' }, 500);

  const { data: cuentasTodas, error: errCuentas } = await supabase.from('google_cuentas').select('id,user_id,estado,scopes').eq('estado', 'activa');
  if (errCuentas) return json({ error: 'sin_cuentas' }, 500);
  const cuentas = (cuentasTodas ?? []).filter(cuentaConCorreo);

  const resumen: any[] = [];
  for (const cuenta of cuentas) {
    try {
      const { data: refresh } = await supabase.rpc('google_leer_token', { p_cuenta_id: cuenta.id });
      const acceso = refresh ? await accesoDesde(refresh) : { error: 'sin_token' };
      if (!acceso.token) {
        await supabase.rpc('google_marcar_cuenta', { p_cuenta_id: cuenta.id, p_estado: acceso.revocada ? 'revocada' : 'error', p_error: acceso.error ?? 'error' });
        await supabase.rpc('correos_error', { p_user_id: cuenta.user_id, p_cuenta_id: cuenta.id, p_error: `cuenta: ${acceso.error ?? 'error'}` });
        resumen.push({ error: `cuenta: ${acceso.error ?? 'error'}` });
        continue;
      }
      const token = acceso.token;

      const { data: reglas } = await supabase.from('correos_fuente').select('etiqueta,frente_id').eq('cuenta_id', cuenta.id);
      const etiquetas = await gmail('labels', new URLSearchParams({ fields: 'labels(id,name)' }), token);
      const nombres = new Map<string, string>((etiquetas.labels ?? []).map((e: any) => [String(e.id), String(e.name)]));

      const lista = await gmail('messages', new URLSearchParams({ q: consultaGmail(), maxResults: String(MAX_CORREOS_POR_CUENTA), fields: 'messages(id)' }), token);
      const ids: string[] = (lista.messages ?? []).map((m: any) => String(m.id)).slice(0, MAX_CORREOS_POR_CUENTA);

      const mensajes = await Promise.all(ids.map(id => {
        const params = new URLSearchParams({ format: 'metadata', fields: 'id,threadId,snippet,internalDate,labelIds,payload/headers' });
        for (const c of CABECERAS) params.append('metadataHeaders', c);
        return gmail(`messages/${encodeURIComponent(id)}`, params, token);
      }));

      const filas = mensajes.map((mensaje: any) => normalizarCorreo({ mensaje, nombresDeEtiqueta: nombres, reglas: reglas ?? [] })).filter(Boolean);
      const { error } = await supabase.rpc('correos_reemplazar', { p_user_id: cuenta.user_id, p_cuenta_id: cuenta.id, p_filas: filas });
      if (error) throw new Error('guardado_fallido');
      resumen.push({ correos: filas.length });
    } catch (e) {
      const motivo = e instanceof Error ? e.message : 'error';
      await supabase.rpc('correos_error', { p_user_id: cuenta.user_id, p_cuenta_id: cuenta.id, p_error: motivo });
      resumen.push({ error: motivo });
    }
  }
  await supabase.rpc('correos_limpiar');
  return json({ cuentas: cuentas.length, resumen });
});
