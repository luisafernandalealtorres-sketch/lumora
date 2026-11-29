// Fotos que Luisa adjunta al chat de Lu (por ejemplo, un recibo). Lógica pura y compartida: el navegador la usa para reducir la foto y el
// servidor para validarla ANTES de enviarla a la IA. La foto NO se guarda en ninguna parte: viaja a Anthropic solo para leerla en esa respuesta.

export const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGENES = 3;
export const MAX_BASE64_POR_IMAGEN = 2_500_000;     // ~1,8 MB reales; la foto ya viene reducida por el navegador
export const MAX_BASE64_TOTAL = 4_000_000;          // por debajo del límite de 4,5 MB de una petición en Vercel
export const LADO_MAXIMO = 1568;                    // lado largo máximo: más grande no mejora la lectura y cuesta más

/** Tamaño reducido conservando la proporción (nunca agranda). */
export function dimensionesReducidas(ancho, alto, max = LADO_MAXIMO) {
  const a = Math.max(1, Math.round(Number(ancho) || 0)), b = Math.max(1, Math.round(Number(alto) || 0));
  const lado = Math.max(a, b);
  if (lado <= max) return { ancho: a, alto: b };
  const f = max / lado;
  return { ancho: Math.max(1, Math.round(a * f)), alto: Math.max(1, Math.round(b * f)) };
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** ¿Los primeros bytes de la imagen corresponden al tipo que dice ser? (un archivo cualquiera con otro nombre no pasa) */
export function firmaCoincide(tipo, datos) {
  try {
    const bytes = atob(datos.slice(0, 16));
    if (tipo === 'image/jpeg') return bytes.charCodeAt(0) === 0xff && bytes.charCodeAt(1) === 0xd8 && bytes.charCodeAt(2) === 0xff;
    if (tipo === 'image/png') return bytes.startsWith('\x89PNG\r\n\x1a\n');
    if (tipo === 'image/webp') return bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP';
  } catch { /* base64 inválido */ }
  return false;
}

/**
 * Valida las imágenes que manda el navegador: { media_type, datos } con datos en base64 sin prefijo.
 * @returns {{ ok: true, imagenes: Array<{media_type:string, data:string}> } | { ok: false, codigo: 'imagen' }}
 */
export function validarImagenes(entrada) {
  if (entrada === undefined || entrada === null) return { ok: true, imagenes: [] };
  if (!Array.isArray(entrada) || entrada.length > MAX_IMAGENES) return { ok: false, codigo: 'imagen' };
  let total = 0;
  const imagenes = [];
  for (const i of entrada) {
    const tipo = i?.media_type, datos = i?.datos;
    if (!TIPOS_IMAGEN.includes(tipo) || typeof datos !== 'string' || datos.length < 100 || datos.length > MAX_BASE64_POR_IMAGEN) return { ok: false, codigo: 'imagen' };
    total += datos.length;
    if (total > MAX_BASE64_TOTAL || !BASE64.test(datos) || !firmaCoincide(tipo, datos)) return { ok: false, codigo: 'imagen' };
    imagenes.push({ media_type: tipo, data: datos });
  }
  return { ok: true, imagenes };
}

/** Historial en formato de la API con las imágenes pegadas al ÚLTIMO mensaje del usuario (las anteriores nunca se reenvían). */
export function conImagenes(mensajes, imagenes) {
  if (!imagenes?.length) return mensajes;
  const copia = [...mensajes];
  const i = copia.length - 1;
  if (i < 0 || copia[i].role !== 'user') return mensajes;
  copia[i] = {
    role: 'user',
    content: [...imagenes.map(m => ({ type: 'image', source: { type: 'base64', media_type: m.media_type, data: m.data } })), { type: 'text', text: copia[i].content }],
  };
  return copia;
}
