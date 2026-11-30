// Conexiones de Google: qué cuentas hay, cuáles están conectadas y qué calendarios alimentan la agenda. Lógica pura.
//
// Las cuentas salen de dos lugares: las que ya están conectadas (`google_cuentas`) y las que se conocen por los
// calendarios (`calendarios_fuente.cuenta`) aunque todavía no estén conectadas. Nada se inventa: una cuenta sin
// conexión se muestra como «sin conectar», nunca como si estuviera sincronizando.

export const SCOPE_EVENTOS = 'https://www.googleapis.com/auth/calendar.events.readonly';
export const SCOPE_CORREO = 'https://www.googleapis.com/auth/gmail.readonly';
export const SCOPE_AGENDAR = 'https://www.googleapis.com/auth/calendar.events';
export const SCOPE_GESTIONAR = 'https://www.googleapis.com/auth/gmail.modify';   // redactar borradores y mover a la papelera (incluye leer)
/** ¿Los permisos concedidos permiten leer correos? Sirve el de solo lectura o el de gestión, que lo incluye. */
export const tieneCorreo = scopes => Array.isArray(scopes) && (scopes.includes(SCOPE_CORREO) || scopes.includes(SCOPE_GESTIONAR));
export const tieneGestion = scopes => Array.isArray(scopes) && scopes.includes(SCOPE_GESTIONAR);
export const SCOPES_CONEXION = ['openid', 'email', SCOPE_EVENTOS];
/**
 * Permisos que se piden al conectar una cuenta. Cada capacidad es opcional y por cuenta: con `correo` se pide además la lectura de Gmail;
 * con `agendar` el permiso de crear eventos (que ya incluye leerlos, así que reemplaza al de solo lectura).
 * Quien reconecta una cuenta debe volver a pedir TODO lo que ya tenía, porque cada conexión reemplaza los permisos anteriores.
 */
export function scopesDeConexion({ correo = false, agendar = false, gestionar = false } = {}) {
  const base = agendar ? ['openid', 'email', SCOPE_AGENDAR] : [...SCOPES_CONEXION];
  if (gestionar) return [...base, SCOPE_GESTIONAR];   // el permiso de gestión ya incluye leer correos
  return correo ? [...base, SCOPE_CORREO] : base;
}

/** Dirección interna para (re)conectar una cuenta conservando lo que ya tenía y sumando lo que se pide. */
export function enlaceConectar(email, { correo = false, agendar = false, gestionar = false } = {}) {
  const p = new URLSearchParams();
  if (email) p.set('cuenta', email);
  if (correo) p.set('correo', '1');
  if (agendar) p.set('agendar', '1');
  if (gestionar) p.set('gestionar', '1');
  const s = p.toString();
  return s ? `/api/google/conectar?${s}` : '/api/google/conectar';
}

// Resultado del retorno de Google (parámetro ?google=...). Un código desconocido no se muestra.
const MENSAJES = {
  conectada: { tono: 'exito', texto: 'Cuenta conectada. La agenda empezará a sincronizarse con ella en la próxima corrida.' },
  cancelada: { tono: 'neutro', texto: 'Cancelaste la conexión. No se guardó nada.' },
  permiso_incompleto: { tono: 'advertencia', texto: 'No diste el permiso para ver los eventos del calendario. Vuelve a conectar y deja marcada esa casilla.' },
  sin_token: { tono: 'advertencia', texto: 'Google no entregó un permiso duradero. Vuelve a conectar la cuenta.' },
  sin_correo: { tono: 'peligro', texto: 'No se pudo saber con qué cuenta te conectaste. Intenta de nuevo.' },
  estado_invalido: { tono: 'peligro', texto: 'El enlace de conexión venció o ya se usó. Empieza de nuevo desde aquí.' },
  solicitud_invalida: { tono: 'peligro', texto: 'La respuesta de Google llegó incompleta. Intenta de nuevo.' },
  intercambio_fallido: { tono: 'peligro', texto: 'Google no aceptó la conexión. Intenta de nuevo; si se repite, revisa el cliente OAuth.' },
  no_guardada: { tono: 'peligro', texto: 'La conexión funcionó pero no se pudo guardar. Intenta de nuevo.' },
  sin_configurar: { tono: 'advertencia', texto: 'Falta configurar las credenciales de Google. No se inició ninguna conexión.' },
  no_iniciada: { tono: 'peligro', texto: 'No se pudo iniciar la conexión. Intenta de nuevo.' },
};

export function mensajeGoogle(codigo) {
  return Object.hasOwn(MENSAJES, codigo ?? '') ? MENSAJES[codigo] : null;
}

/** Estado de los correos de una cuenta: activo solo si concedió el permiso de Gmail. */
function estadoCorreo(cuenta, correos) {
  const activo = tieneCorreo(cuenta.scopes);
  const e = (correos ?? []).find(x => x.cuenta_id === cuenta.id);
  return { activo, ultimaSincronizacion: activo ? e?.ultima_sincronizacion ?? null : null, error: activo ? e?.ultimo_error ?? null : null };
}

const norm = c => String(c ?? '').trim().toLowerCase();

/**
 * Cuentas con su estado y sus calendarios.
 * @param {object} p
 * @param {Array} p.cuentas  Filas de google_cuentas: { id, email, estado, conectada_en, ultimo_error, scopes }
 * @param {Array} [p.correos]  Filas de correos_estado: { cuenta_id, ultima_sincronizacion, ultimo_error }
 * @param {Array} p.fuentes  Filas de calendarios_fuente: { calendario_id, nombre, frente_id, estado, cuenta, cuenta_id, ultima_sincronizacion, ultimo_error }
 * @returns {Array<{ email, estado, cuentaId, conectadaEn, error, calendarios }>} con estado:
 *   'conectada' | 'revocada' | 'error' | 'sin_conectar'
 */
export function cuentasConEstado({ cuentas, fuentes, correos = [] }) {
  const porEmail = new Map();
  for (const c of cuentas ?? []) {
    porEmail.set(norm(c.email), { email: norm(c.email), estado: c.estado === 'activa' ? 'conectada' : c.estado, cuentaId: c.id, conectadaEn: c.conectada_en ?? null, error: c.ultimo_error ?? null, calendarios: [],
      correo: estadoCorreo(c, correos), agendar: { activo: Array.isArray(c.scopes) && c.scopes.includes(SCOPE_AGENDAR) }, gestionar: { activo: tieneGestion(c.scopes) } });
  }
  for (const f of fuentes ?? []) {
    const email = norm(f.cuenta);
    if (!email) continue;
    if (!porEmail.has(email)) porEmail.set(email, { email, estado: 'sin_conectar', cuentaId: null, conectadaEn: null, error: null, calendarios: [], correo: { activo: false, ultimaSincronizacion: null, error: null }, agendar: { activo: false }, gestionar: { activo: false } });
    porEmail.get(email).calendarios.push({
      id: f.calendario_id, nombre: f.nombre, frente: f.frente_id ?? null, estado: f.estado,
      ultimaSincronizacion: f.ultima_sincronizacion ?? null, error: f.ultimo_error ?? null,
    });
  }
  const orden = { conectada: 0, error: 1, revocada: 2, sin_conectar: 3 };
  return [...porEmail.values()].sort((a, b) => (orden[a.estado] ?? 9) - (orden[b.estado] ?? 9) || a.email.localeCompare(b.email));
}

/** Correo válido para usar como pista (login_hint) en la ventana de Google; si no lo es, no se envía. */
export function pistaDeCuenta(valor) {
  const v = String(valor ?? '').trim().toLowerCase();
  return /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(v) && v.length <= 254 ? v : null;
}

/**
 * Dirección de Google para iniciar la conexión. `nonce` es el código de un solo uso que creó la base para esta sesión.
 * Pide solo lectura de eventos y el correo de la cuenta (y, si `correo` es true, la lectura de Gmail); `access_type=offline` + `prompt=consent` garantizan un permiso duradero.
 */
export function urlAutorizacionGoogle({ clientId, supabaseUrl, nonce, pista = null, correo = false, agendar = false, gestionar = false }) {
  const params = {
    client_id: clientId,
    redirect_uri: `${String(supabaseUrl).replace(/\/+$/, '')}/functions/v1/google-oauth`,
    response_type: 'code',
    scope: scopesDeConexion({ correo: correo === true, agendar: agendar === true, gestionar: gestionar === true }).join(' '),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'false',
    state: nonce,
  };
  const p = pistaDeCuenta(pista);
  if (p) params.login_hint = p;
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams(params).toString()}`;
}
