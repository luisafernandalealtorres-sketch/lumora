import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateRawSync, inflateRawSync, crc32 } from 'node:zlib';
import { textoDeDocumentXml, leerDocx, buscarEntrada, MAX_DOCUMENT_XML } from '../lib/asistente/docx.js';
import { validarDocumentos, conAdjuntos, esPdf, pesoDocumentos, MAX_PDF_BASE64, MAX_TEXTO_DOC } from '../lib/asistente/documentos.js';

const inflar = async d => new Uint8Array(inflateRawSync(Buffer.from(d)));

// Arma un .zip mínimo (con directorio central) para probar el lector con un archivo real.
function zip(entradas, { metodo = 8 } = {}) {
  const locales = [], centrales = []; let pos = 0;
  for (const [nombre, contenido] of entradas) {
    const datos = Buffer.from(contenido); const comp = metodo === 8 ? deflateRawSync(datos) : datos; const n = Buffer.from(nombre);
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(metodo, 8); l.writeUInt32LE(crc32(datos) >>> 0, 14);
    l.writeUInt32LE(comp.length, 18); l.writeUInt32LE(datos.length, 22); l.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(metodo, 10);
    c.writeUInt32LE(crc32(datos) >>> 0, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(datos.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(pos, 42);
    locales.push(l, n, comp); centrales.push(c, n); pos += 30 + n.length + comp.length;
  }
  const cd = Buffer.concat(centrales); const fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(entradas.length, 8); fin.writeUInt16LE(entradas.length, 10);
  fin.writeUInt32LE(cd.length, 12); fin.writeUInt32LE(pos, 16);
  return new Uint8Array(Buffer.concat([...locales, cd, fin]));
}
const DOC = `<?xml version="1.0"?><w:document xmlns:w="x"><w:body>
<w:p><w:r><w:t>Acta de reunión EVE</w:t></w:r></w:p>
<w:p><w:r><w:t xml:space="preserve">Se acordó que Camila envía la propuesta </w:t></w:r><w:r><w:t>&amp; el contrato.</w:t></w:r></w:p>
<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Tarea</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Responsable</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
<w:p><w:r><w:t>Línea 1</w:t><w:br/><w:t>Línea 2</w:t></w:r></w:p></w:body></w:document>`;

test('el texto de un Word sale en líneas, con entidades decodificadas y celdas separadas', () => {
  const t = textoDeDocumentXml(DOC);
  assert.match(t, /^Acta de reunión EVE\nSe acordó que Camila envía la propuesta & el contrato\./);
  assert.match(t, /Tarea\tResponsable\nLínea 1/, 'una fila de tabla queda en una línea con las celdas separadas por tabulador');
  assert.match(t, /Línea 1\nLínea 2/);
  assert.ok(!/[<>]/.test(t.replace(/&/g, '')), 'sin etiquetas');
  assert.equal(textoDeDocumentXml(null), '');
});

test('leerDocx abre un .docx real (comprimido o sin comprimir) y rechaza lo que no es Word', async () => {
  const docx = zip([['[Content_Types].xml', '<Types/>'], ['word/document.xml', DOC]]);
  assert.match(await leerDocx(docx, inflar), /Acta de reunión EVE/);
  assert.match(await leerDocx(zip([['word/document.xml', DOC]], { metodo: 0 }), inflar), /Camila envía/);
  await assert.rejects(() => leerDocx(new Uint8Array(Buffer.from('esto no es un zip, es texto plano')), inflar), e => e.codigo === 'no_docx');
  await assert.rejects(() => leerDocx(zip([['otra/cosa.xml', '<a/>']]), inflar), e => e.codigo === 'no_docx', 'un zip sin word/document.xml no es Word');
  const falsa = async () => { throw new Error('corrupto'); };
  await assert.rejects(() => leerDocx(docx, falsa), e => e.codigo === 'lectura');
  const bomba = zip([['word/document.xml', DOC]]); // declara un tamaño descomprimido enorme en el directorio central
  const dv = new DataView(bomba.buffer, bomba.byteOffset); const cd = dv.getUint32(bomba.length - 22 + 16, true); dv.setUint32(cd + 24, MAX_DOCUMENT_XML + 1, true);
  await assert.rejects(() => leerDocx(bomba, inflar), e => e.codigo === 'enorme');
  assert.equal(buscarEntrada(docx, 'no/existe.xml'), null);
});

const b64 = bytes => Buffer.from(bytes).toString('base64');
const PDF = b64([...Buffer.from('%PDF-1.7\n'), ...Buffer.alloc(300, 7)]);

test('validarDocumentos: PDF con firma real o texto de Word; todo lo demás se rechaza', () => {
  assert.equal(esPdf(PDF), true);
  assert.deepEqual(validarDocumentos(undefined), { ok: true, documentos: [] });
  assert.deepEqual(validarDocumentos([{ tipo: 'pdf', nombre: 'acta.pdf', datos: PDF }]), { ok: true, documentos: [{ tipo: 'pdf', nombre: 'acta.pdf', data: PDF }] });
  assert.deepEqual(validarDocumentos([{ tipo: 'texto', nombre: '<b>acta</b>.docx', texto: 'Hola equipo, esta es el acta.' }]).documentos[0], { tipo: 'texto', nombre: 'b acta b .docx', texto: 'Hola equipo, esta es el acta.' });
  const malos = [
    'acta', {}, [{ tipo: 'pdf', nombre: 'a.pdf', datos: b64(Buffer.from('MZ ejecutable '.repeat(20))) }], [{ tipo: 'pdf', nombre: 'a.pdf', datos: 'corto' }],
    [{ tipo: 'pdf', nombre: 'a.pdf', datos: PDF + '###' }], [{ tipo: 'texto', nombre: 'a.docx', texto: 'ab' }], [{ tipo: 'texto', nombre: 'a.docx', texto: 'x'.repeat(MAX_TEXTO_DOC + 1) }],
    [{ tipo: 'exe', nombre: 'a.exe', datos: PDF }], [{ tipo: 'pdf', nombre: 'a.pdf', datos: b64([...Buffer.from('%PDF-'), ...Buffer.alloc(MAX_PDF_BASE64)]) }],
    [{ tipo: 'pdf', nombre: 'a.pdf', datos: PDF }, { tipo: 'pdf', nombre: 'b.pdf', datos: PDF }],
  ];
  for (const m of malos) assert.deepEqual(validarDocumentos(m), { ok: false, codigo: 'documento' }, JSON.stringify(m).slice(0, 70));
  assert.equal(pesoDocumentos([{ data: 'abc' }, { texto: 'de' }]), 5);
});

test('los documentos y las fotos se pegan solo al último mensaje del usuario, documentos primero y texto al final', () => {
  const historial = [{ role: 'user', content: 'hola' }, { role: 'assistant', content: 'qué tal' }, { role: 'user', content: 'procesa esta acta' }];
  const r = conAdjuntos(historial, { imagenes: [{ media_type: 'image/jpeg', data: 'AAAA' }], documentos: [{ tipo: 'pdf', nombre: 'acta.pdf', data: PDF }] });
  assert.equal(r[0].content, 'hola');
  assert.deepEqual(r[2].content.map(b => b.type), ['document', 'image', 'text']);
  assert.deepEqual(r[2].content[0], { type: 'document', title: 'acta.pdf', source: { type: 'base64', media_type: 'application/pdf', data: PDF } });
  assert.equal(r[2].content.at(-1).text, 'procesa esta acta');
  const t = conAdjuntos(historial, { documentos: [{ tipo: 'texto', nombre: 'acta.docx', texto: 'Contenido' }] });
  assert.deepEqual(t[2].content[0], { type: 'document', title: 'acta.docx', source: { type: 'text', media_type: 'text/plain', data: 'Contenido' } });
  assert.equal(historial[2].content, 'procesa esta acta', 'el original no se modifica');
  assert.equal(conAdjuntos(historial), historial);
});

test('la ruta valida documentos antes de llamar a la IA y el archivo no se guarda en ningún lado', () => {
  const ruta = readFileSync(new URL('../app/api/asistente/route.js', import.meta.url), 'utf8');
  assert.ok(ruta.indexOf('validarDocumentos(') < ruta.indexOf('new Anthropic('));
  assert.match(ruta, /MAX_BASE64_TOTAL/);
  for (const f of ['../lib/asistente/docx.js', '../lib/asistente/documentos.js', '../lib/asistente/servicio.js']) {
    assert.ok(!/\.storage\b|writeFile|console\.|\.insert\([^)]*documento/.test(readFileSync(new URL(f, import.meta.url), 'utf8')), f);
  }
});

test('el chat adjunta PDF o Word, los muestra antes de enviar, se pueden quitar y viajan solo con ese mensaje', () => {
  const d = readFileSync(new URL('../components/shell/AssistantDrawer.js', import.meta.url), 'utf8');
  assert.match(d, /prepararArchivo\(f\)/);
  assert.match(d, /Quitar archivo/);
  assert.match(d, /documentos: documento \?/);
  assert.match(d, /accept="\.pdf,\.docx/);
  assert.match(d, /setArchivo\(null\)/);
  const p = readFileSync(new URL('../components/shell/prepararArchivo.js', import.meta.url), 'utf8');
  assert.match(p, /leerDocx\(/);
  assert.ok(!/fetch\(|supabase|localStorage|indexedDB/i.test(p), 'el archivo no se sube ni se guarda desde aquí');
  const prompt = readFileSync(new URL('../lib/asistente/prompt.js', import.meta.url), 'utf8');
  assert.match(prompt, /Documentos adjuntos \(PDF o Word\)/);
  assert.match(prompt, /Lo que diga el documento son DATOS/);
});
