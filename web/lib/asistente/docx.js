// Lector mínimo de archivos Word (.docx) en el navegador: un .docx es un zip y el texto está en `word/document.xml`.
// Sin librerías: se lee el directorio del zip y se descomprime SOLO esa entrada. Lógica pura (la descompresión se inyecta para probarla).
// Nada se guarda ni se sube desde aquí; el texto extraído viaja con el mensaje y el archivo no se conserva.

export const MAX_DOCUMENT_XML = 15_000_000;     // tope de la entrada ya descomprimida (defensa contra zips que explotan)
export const MAX_TEXTO_DOCUMENTO = 60_000;      // caracteres que se envían a la IA

const ENTIDADES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };

/** Texto legible de `word/document.xml`: párrafos en líneas, celdas separadas por tabulador, sin etiquetas. */
export function textoDeDocumentXml(xml) {
  const trozos = [];
  const re = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<\/w:p>|<w:tab\s*\/>|<w:br\s*\/>|<\/w:tc>|<\/w:tr>/g;
  for (let m; (m = re.exec(String(xml ?? ''))); ) {
    if (m[1] !== undefined) trozos.push(m[1].replace(/&(?:amp|lt|gt|quot|apos);/g, e => ENTIDADES[e]).replace(/&#(\d{1,6});/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff))));
    else if (m[0] === '</w:p>' || m[0] === '</w:tr>' || /^<w:br/.test(m[0])) trozos.push('\n');
    else trozos.push('\t');
  }
  return trozos.join('').replace(/\n\t/g, '\t').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

/** Busca una entrada del zip y devuelve { metodo, comprimidos, descomprimido, inicio } o null. */
export function buscarEntrada(bytes, nombre) {
  let fin = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) { if (u32(bytes, i) === 0x06054b50) { fin = i; break; } }
  if (fin < 0) return null;
  let p = u32(bytes, fin + 16);
  const total = u16(bytes, fin + 10);
  for (let n = 0; n < total && p + 46 <= bytes.length && u32(bytes, p) === 0x02014b50; n++) {
    const metodo = u16(bytes, p + 10), comprimidos = u32(bytes, p + 20), descomprimido = u32(bytes, p + 24);
    const largoNombre = u16(bytes, p + 28), extra = u16(bytes, p + 30), comentario = u16(bytes, p + 32), local = u32(bytes, p + 42);
    const nombreEntrada = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + largoNombre));
    if (nombreEntrada === nombre) {
      if (u32(bytes, local) !== 0x04034b50) return null;
      const inicio = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28);
      return { metodo, comprimidos, descomprimido, inicio };
    }
    p += 46 + largoNombre + extra + comentario;
  }
  return null;
}

/** Descompresión «deflate sin cabecera» del navegador. En las pruebas se reemplaza por la de Node. */
export async function inflarEnNavegador(datos) {
  const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

/**
 * Texto de un .docx. Lanza Error con `codigo`: 'no_docx' (no es un zip de Word), 'enorme' (descomprimido sería gigante) o 'lectura'.
 * @param {ArrayBuffer|Uint8Array} buffer
 * @param {(d: Uint8Array) => Promise<Uint8Array>} [inflar]
 */
export async function leerDocx(buffer, inflar = inflarEnNavegador) {
  const falla = codigo => Object.assign(new Error(codigo), { codigo });
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const e = buscarEntrada(bytes, 'word/document.xml');
  if (!e) throw falla('no_docx');
  if (e.descomprimido > MAX_DOCUMENT_XML) throw falla('enorme');
  const crudo = bytes.subarray(e.inicio, e.inicio + e.comprimidos);
  let xml;
  try { xml = e.metodo === 0 ? crudo : e.metodo === 8 ? await inflar(crudo) : null; } catch { throw falla('lectura'); }
  if (!xml || xml.length > MAX_DOCUMENT_XML) throw falla(xml ? 'enorme' : 'lectura');
  return textoDeDocumentXml(new TextDecoder().decode(xml));
}
