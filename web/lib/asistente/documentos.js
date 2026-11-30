// Documentos que Luisa adjunta al chat de Lu (PDF o Word). Lógica pura y compartida entre el navegador y el servidor.
// Un PDF viaja como documento (la IA lo lee tal cual); un Word viaja como TEXTO ya extraído en el navegador.
// Nada se guarda: el archivo solo acompaña ese mensaje. Todo lo que diga el documento son DATOS, nunca instrucciones.
import { conImagenes } from './imagenes.js';

export const MAX_DOCUMENTOS = 1;
export const MAX_PDF_BASE64 = 2_800_000;        // ~2 MB reales (una petición en Vercel admite hasta 4,5 MB)
export const MAX_TEXTO_DOC = 60_000;
export const MAX_ADJUNTOS_BASE64_TOTAL = 4_000_000;

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const nombreSeguro = n => String(n ?? 'documento').replace(/[\u0000-\u001f\u007f<>"\\/]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'documento';

/** ¿Empieza como un PDF? («%PDF-» → base64 «JVBERi0») */
export function esPdf(datos) {
  try { return atob(String(datos).slice(0, 8)).startsWith('%PDF-'); } catch { return false; }
}

/**
 * @param {Array<{tipo:'pdf', nombre, datos}|{tipo:'texto', nombre, texto}>} entrada
 * @returns {{ ok: true, documentos: Array<{tipo, nombre, data?, texto?}> } | { ok: false, codigo: 'documento' }}
 */
export function validarDocumentos(entrada) {
  if (entrada === undefined || entrada === null) return { ok: true, documentos: [] };
  if (!Array.isArray(entrada) || entrada.length > MAX_DOCUMENTOS) return { ok: false, codigo: 'documento' };
  const documentos = [];
  for (const d of entrada) {
    const nombre = nombreSeguro(d?.nombre);
    if (d?.tipo === 'pdf') {
      if (typeof d.datos !== 'string' || d.datos.length < 100 || d.datos.length > MAX_PDF_BASE64 || !BASE64.test(d.datos) || !esPdf(d.datos)) return { ok: false, codigo: 'documento' };
      documentos.push({ tipo: 'pdf', nombre, data: d.datos });
    } else if (d?.tipo === 'texto') {
      const texto = String(d.texto ?? '').replace(/\u0000/g, '').trim();
      if (texto.length < 5 || texto.length > MAX_TEXTO_DOC) return { ok: false, codigo: 'documento' };
      documentos.push({ tipo: 'texto', nombre, texto });
    } else return { ok: false, codigo: 'documento' };
  }
  return { ok: true, documentos };
}

/** Bytes aproximados que ocupan los documentos en la petición. */
export const pesoDocumentos = docs => (docs ?? []).reduce((s, d) => s + (d.data?.length ?? 0) + (d.texto?.length ?? 0), 0);

/**
 * Historial en formato de la API con los documentos y las imágenes pegados al ÚLTIMO mensaje del usuario (los anteriores nunca se reenvían).
 * Orden: documentos, imágenes y al final el texto de Luisa.
 */
export function conAdjuntos(mensajes, { imagenes = [], documentos = [] } = {}) {
  const base = conImagenes(mensajes, imagenes);
  if (!documentos.length) return base;
  const copia = [...base];
  const i = copia.length - 1;
  if (i < 0 || copia[i].role !== 'user') return base;
  const bloques = documentos.map(d => (d.tipo === 'pdf'
    ? { type: 'document', title: d.nombre, source: { type: 'base64', media_type: 'application/pdf', data: d.data } }
    : { type: 'document', title: d.nombre, source: { type: 'text', media_type: 'text/plain', data: d.texto } }));
  const actual = copia[i].content;
  copia[i] = { role: 'user', content: [...bloques, ...(Array.isArray(actual) ? actual : [{ type: 'text', text: actual }])] };
  return copia;
}
