import { leerDocx } from '@/lib/asistente/docx';
import { MAX_PDF_BASE64, MAX_TEXTO_DOC } from '@/lib/asistente/documentos';

// Prepara un PDF o un Word (.docx) para adjuntarlo al chat de Lu. Un PDF se envía tal cual; de un Word se extrae el TEXTO aquí mismo.
// El archivo NO se sube ni se guarda: solo acompaña ese mensaje. Lanza un Error con `codigo`: 'tipo', 'pesado', 'vacio' o 'lectura'.

const MAX_ARCHIVO = 8_000_000;
const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const aBase64 = bytes => {
  let texto = '';
  for (let i = 0; i < bytes.length; i += 0x8000) texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(texto);
};

export async function prepararArchivo(archivo) {
  const falla = codigo => Object.assign(new Error(codigo), { codigo });
  const nombre = String(archivo?.name ?? 'documento').slice(0, 80);
  const esPdf = archivo?.type === 'application/pdf' || /\.pdf$/i.test(nombre);
  const esDocx = archivo?.type === MIME_DOCX || /\.docx$/i.test(nombre);
  if (!esPdf && !esDocx) throw falla('tipo');
  if (archivo.size > MAX_ARCHIVO) throw falla('pesado');
  let buffer;
  try { buffer = await archivo.arrayBuffer(); } catch { throw falla('lectura'); }
  const bytes = new Uint8Array(buffer);
  if (esPdf) {
    const datos = aBase64(bytes);
    if (datos.length > MAX_PDF_BASE64) throw falla('pesado');
    return { tipo: 'pdf', nombre, datos, detalle: `${Math.max(1, Math.round(bytes.length / 1024))} KB` };
  }
  let texto;
  try { texto = await leerDocx(bytes); } catch (e) { throw falla(e?.codigo === 'enorme' ? 'pesado' : 'lectura'); }
  if (texto.length < 5) throw falla('vacio');
  const truncado = texto.length > MAX_TEXTO_DOC;
  return { tipo: 'texto', nombre, texto: truncado ? texto.slice(0, MAX_TEXTO_DOC) : texto, detalle: `${Math.min(texto.length, MAX_TEXTO_DOC).toLocaleString('es-CO')} caracteres`, truncado };
}

export const MENSAJES_ARCHIVO = {
  tipo: 'Solo puedo leer PDF o Word (.docx). Si es un .doc antiguo, guárdalo como .docx o PDF.',
  pesado: 'El archivo es demasiado grande (un PDF de hasta unos 2 MB). Prueba con uno más corto o pega el texto.',
  vacio: 'No encontré texto en ese archivo. Si es un escaneo, adjúntalo como PDF.',
  lectura: 'No pude abrir ese archivo. Prueba con otro o pega el texto en el chat.',
};
