// Lógica pura de «redactar y ordenar correos»: valida lo que se pide y arma el borrador. Sin red.
// COPIA IDÉNTICA en web/lib/domain/gestionCorreo.js (una prueba comprueba que no se separen).
// Esta función NUNCA envía correos ni los borra para siempre: solo crea borradores y mueve mensajes a la papelera (recuperable).

export const SCOPE_GESTIONAR = 'https://www.googleapis.com/auth/gmail.modify';
export const MAX_DESTINATARIOS = 5;
export const MAX_ASUNTO = 200;
export const MAX_CUERPO = 20000;
export const MAX_PAPELERA = 25;

export const MENSAJES_GESTION = {
  para: 'Pon entre 1 y 5 destinatarios con correos válidos.',
  asunto: 'Ponle un asunto (hasta 200 caracteres).',
  cuerpo: 'Escribe el mensaje (hasta 20.000 caracteres).',
  cuenta: 'Elige la cuenta de Gmail.',
  ids: 'Elige al menos un correo (hasta 25).',
  sin_permiso_gestionar: 'Esa cuenta no tiene activado «Redactar y ordenar correos». Actívalo en Conexiones.',
  google: 'Gmail no aceptó la solicitud. Intenta de nuevo.',
  sin_sesion: 'Tu sesión expiró. Vuelve a entrar.',
};

const CORREO = /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Borrador válido o { ok: false, error }. El asunto es de una sola línea (sin saltos que permitan inyectar cabeceras). */
export function validarBorrador(b) {
  const crudo = Array.isArray(b?.para) ? b.para.join(',') : String(b?.para ?? '');
  const para = [...new Set(crudo.split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean))];
  if (!para.length || para.length > MAX_DESTINATARIOS || para.some(x => x.length > 254 || !CORREO.test(x))) return { ok: false, error: 'para' };
  const asunto = String(b?.asunto ?? '').replace(new RegExp('[\u0000-\u001f\u007f\u2028\u2029]+', 'g'), ' ').replace(/\s+/g, ' ').trim();
  if (!asunto || asunto.length > MAX_ASUNTO) return { ok: false, error: 'asunto' };
  const cuerpo = String(b?.cuerpo ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  if (!cuerpo || cuerpo.length > MAX_CUERPO) return { ok: false, error: 'cuerpo' };
  return { ok: true, borrador: { para, asunto, cuerpo } };
}

/** Ids (uuid) de los correos a mover a la papelera: sin repetidos, de 1 a 25; si alguno no es un uuid, se rechaza todo. */
export function validarPapelera(ids) {
  const lista = [...new Set((Array.isArray(ids) ? ids : []).map(x => String(x ?? '').trim().toLowerCase()))];
  if (!lista.length || lista.length > MAX_PAPELERA || lista.some(x => !UUID.test(x))) return { ok: false, error: 'ids' };
  return { ok: true, ids: lista };
}

const aBase64 = texto => {
  let bin = '';
  for (const byte of new TextEncoder().encode(texto)) bin += String.fromCharCode(byte);
  return btoa(bin);
};
const base64url = b64 => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Asunto listo para la cabecera: ASCII tal cual; con tildes o emojis, en palabras codificadas (RFC 2047) de hasta 45 bytes. */
export function asuntoCodificado(asunto) {
  if (/^[\x20-\x7e]*$/.test(asunto)) return asunto;
  const trozos = [];
  let actual = '';
  for (const c of asunto) {
    if (new TextEncoder().encode(actual + c).length > 45) { trozos.push(actual); actual = ''; }
    actual += c;
  }
  if (actual) trozos.push(actual);
  return trozos.map(t => `=?UTF-8?B?${aBase64(t)}?=`).join('\r\n ');
}

/** Mensaje RFC 2822 (texto plano UTF-8) en base64url, como lo pide `drafts.create`. No lleva cabecera From: Gmail pone la de la cuenta. */
export function mimeBorrador({ para, asunto, cuerpo }) {
  const cuerpo64 = (aBase64(cuerpo.replace(/\n/g, '\r\n')).match(/.{1,76}/g) ?? []).join('\r\n');
  const cabeceras = [
    `To: ${para.join(', ')}`,
    `Subject: ${asuntoCodificado(asunto)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
  ];
  return base64url(aBase64(`${cabeceras.join('\r\n')}\r\n\r\n${cuerpo64}\r\n`));
}

/** ¿Esta cuenta puede redactar y ordenar? Activa y con el permiso de Gmail que lo incluye. */
export const cuentaConGestion = cuenta => cuenta?.estado === 'activa' && Array.isArray(cuenta?.scopes) && cuenta.scopes.includes(SCOPE_GESTIONAR);
