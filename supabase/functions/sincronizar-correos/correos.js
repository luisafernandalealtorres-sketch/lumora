// Correos de Home: mensajes no leídos de Gmail sincronizados por la tarea programada. Lógica pura, sin red.
//
// SOLO LECTURA y solo lo mínimo: remitente, asunto, un fragmento corto y la fecha. Nunca se guarda el cuerpo, adjuntos ni destinatarios.
// El frente de cada correo sale de las reglas de `correos_fuente`: una etiqueta de Gmail gana a la regla por defecto de la cuenta.

export const SCOPE_CORREO = 'https://www.googleapis.com/auth/gmail.readonly';
export const SCOPE_GESTIONAR = 'https://www.googleapis.com/auth/gmail.modify';   // permiso de redactar y ordenar: incluye leer
export const FRENTES_VALIDOS = ['tanku', 'ticketcode', 'personal', 'salud', 'familia', 'otros'];
export const MAX_CORREOS_POR_CUENTA = 25;
export const DIAS_VIGENCIA = 7;
export const CABECERAS = ['From', 'Subject', 'Date'];

/** Búsqueda de Gmail: no leídos de la bandeja de entrada, sin promociones, redes ni foros. */
export const consultaGmail = (dias = DIAS_VIGENCIA) => `in:inbox is:unread newer_than:${dias}d -category:promotions -category:social -category:forums`;

// Caracteres de control e invisibles (incluye separadores de línea Unicode y espacios de ancho cero).
const CONTROL = new RegExp('[\u0000-\u001f\u007f\u200b-\u200f\u2028\u2029\ufeff]', 'g');
const ENTIDADES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ' };

/** El fragmento de Gmail llega con entidades HTML (&#39;, &amp;…). Se decodifican y se recorta. */
export function limpiarTexto(texto, max = 200) {
  const t = String(texto ?? '')
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/g, m => ENTIDADES[m] ?? m)
    .replace(/&#(\d{1,7});/g, (_, n) => { const c = Number(n); return c > 31 && c < 0x10ffff ? String.fromCodePoint(c) : ' '; })
    .replace(CONTROL, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** «Ana Pérez <ana@x.co>», «"Ana" <ana@x.co>» o «ana@x.co» → { nombre, correo }. */
export function partirRemitente(from) {
  const crudo = String(from ?? '').trim();
  if (!crudo) return { nombre: null, correo: null };
  const m = /^\s*"?([^"<]*?)"?\s*<\s*([^>\s]+@[^>\s]+)\s*>\s*$/.exec(crudo);
  const correo = (m ? m[2] : /^[^\s<>@]+@[^\s<>@]+$/.test(crudo) ? crudo : '').toLowerCase().slice(0, 200) || null;
  const nombre = limpiarTexto(m ? m[1] : '', 120) || null;
  return { nombre: nombre ?? (correo ? correo.split('@')[0] : null), correo };
}

const cabecera = (mensaje, nombre) => (mensaje?.payload?.headers ?? []).find(h => String(h?.name).toLowerCase() === nombre.toLowerCase())?.value ?? '';

/**
 * Frente de un correo: la primera regla con etiqueta que coincida (por nombre de etiqueta), si no la regla por defecto de la cuenta, si no null.
 * @param {string[]} etiquetasDelCorreo  Nombres de las etiquetas del mensaje
 * @param {Array<{etiqueta:string|null, frente_id:string}>} reglas  Reglas de ESA cuenta
 */
export function frenteDeCorreo(etiquetasDelCorreo, reglas) {
  const propias = new Set((etiquetasDelCorreo ?? []).map(e => String(e).trim().toLowerCase()));
  const validas = (reglas ?? []).filter(r => FRENTES_VALIDOS.includes(r?.frente_id));
  const porEtiqueta = validas.find(r => r.etiqueta && propias.has(String(r.etiqueta).trim().toLowerCase()));
  if (porEtiqueta) return porEtiqueta.frente_id;
  return validas.find(r => !r.etiqueta)?.frente_id ?? null;
}

/**
 * Convierte un mensaje de Gmail (format=metadata) en una fila para `correos_reemplazar`. Null si no sirve o si ya no está sin leer en la bandeja.
 * @param {object} p
 * @param {object} p.mensaje  { id, threadId, snippet, internalDate, labelIds, payload: { headers } }
 * @param {Map<string,string>|Record<string,string>} p.nombresDeEtiqueta  id de etiqueta → nombre
 * @param {Array} p.reglas  Reglas de la cuenta (correos_fuente)
 */
export function normalizarCorreo({ mensaje, nombresDeEtiqueta, reglas }) {
  if (!mensaje?.id) return null;
  const etiquetas = mensaje.labelIds ?? [];
  if (!etiquetas.includes('INBOX') || !etiquetas.includes('UNREAD')) return null;
  const ms = Number(mensaje.internalDate);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const nombres = nombresDeEtiqueta instanceof Map ? nombresDeEtiqueta : new Map(Object.entries(nombresDeEtiqueta ?? {}));
  const { nombre, correo } = partirRemitente(cabecera(mensaje, 'From'));
  return {
    mensaje_id: String(mensaje.id),
    hilo_id: mensaje.threadId ? String(mensaje.threadId) : null,
    remitente_nombre: nombre,
    remitente_correo: correo,
    asunto: limpiarTexto(cabecera(mensaje, 'Subject')) || '(sin asunto)',
    fragmento: limpiarTexto(mensaje.snippet) || null,
    recibido_en: new Date(ms).toISOString(),
    frente_id: frenteDeCorreo(etiquetas.map(id => nombres.get(id)).filter(Boolean), reglas),
  };
}

/** ¿Esta cuenta puede sincronizar correos? Activa y con el permiso de lectura de Gmail entre los concedidos. */
export const cuentaConCorreo = cuenta => cuenta?.estado === 'activa' && Array.isArray(cuenta?.scopes) && (cuenta.scopes.includes(SCOPE_CORREO) || cuenta.scopes.includes(SCOPE_GESTIONAR));
