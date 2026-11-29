import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  limpiarTexto, partirRemitente, frenteDeCorreo, normalizarCorreo, cuentaConCorreo, consultaGmail, SCOPE_CORREO, CABECERAS, MAX_CORREOS_POR_CUENTA,
} from '../../supabase/functions/sincronizar-correos/correos.js';

const mensaje = (extra = {}) => ({
  id: 'm1', threadId: 'h1', snippet: 'Hola Lu, &#39;ojo&#39; con la cotizaci&oacute;n &amp; el contrato', internalDate: String(Date.parse('2026-11-29T15:00:00Z')),
  labelIds: ['INBOX', 'UNREAD', 'Label_7'],
  payload: { headers: [{ name: 'From', value: '"Camila Ríos" <Camila@Cliente.co>' }, { name: 'Subject', value: 'Propuesta   de precios' }, { name: 'To', value: 'yo@x.co' }] },
  ...extra,
});

test('limpiarTexto decodifica entidades, quita caracteres de control y recorta', () => {
  assert.equal(limpiarTexto('a &amp; b &#39;c&#39; &lt;d&gt;'), "a & b 'c' <d>");
  assert.equal(limpiarTexto('uno\u0000\ndos\t\ttres​'), 'uno dos tres');
  assert.equal(limpiarTexto('x'.repeat(300)).length, 200);
  assert.ok(limpiarTexto('x'.repeat(300)).endsWith('…'));
  assert.equal(limpiarTexto(null), '');
  assert.equal(limpiarTexto('&#1114112;'), '', 'un código fuera de rango no rompe');
});

test('partirRemitente separa nombre y dirección en los formatos habituales', () => {
  assert.deepEqual(partirRemitente('"Camila Ríos" <Camila@Cliente.co>'), { nombre: 'Camila Ríos', correo: 'camila@cliente.co' });
  assert.deepEqual(partirRemitente('Banco X <no-reply@banco.com>'), { nombre: 'Banco X', correo: 'no-reply@banco.com' });
  assert.deepEqual(partirRemitente('ana@x.co'), { nombre: 'ana', correo: 'ana@x.co' });
  assert.deepEqual(partirRemitente('<ana@x.co>'), { nombre: 'ana', correo: 'ana@x.co' });
  assert.deepEqual(partirRemitente(''), { nombre: null, correo: null });
  assert.deepEqual(partirRemitente('algo raro sin dirección'), { nombre: null, correo: null });
});

test('el frente sale de la etiqueta, si no de la regla por defecto de la cuenta, si no queda sin asignar', () => {
  const reglas = [{ etiqueta: null, frente_id: 'personal' }, { etiqueta: 'Tanku', frente_id: 'tanku' }, { etiqueta: 'rota', frente_id: 'inventado' }];
  assert.equal(frenteDeCorreo(['tanku'], reglas), 'tanku', 'sin distinguir mayúsculas');
  assert.equal(frenteDeCorreo(['otra'], reglas), 'personal');
  assert.equal(frenteDeCorreo(['rota'], reglas), 'personal', 'una regla con frente inválido se ignora');
  assert.equal(frenteDeCorreo(['tanku'], [{ etiqueta: 'tanku', frente_id: 'tanku' }]), 'tanku');
  assert.equal(frenteDeCorreo(['x'], [{ etiqueta: 'tanku', frente_id: 'tanku' }]), null);
  assert.equal(frenteDeCorreo([], []), null);
});

test('un mensaje se normaliza guardando solo remitente, asunto, fragmento, fecha y frente', () => {
  const fila = normalizarCorreo({ mensaje: mensaje(), nombresDeEtiqueta: new Map([['Label_7', 'Tanku']]), reglas: [{ etiqueta: 'tanku', frente_id: 'tanku' }] });
  assert.deepEqual(fila, {
    mensaje_id: 'm1', hilo_id: 'h1', remitente_nombre: 'Camila Ríos', remitente_correo: 'camila@cliente.co', asunto: 'Propuesta de precios',
    fragmento: "Hola Lu, 'ojo' con la cotizaci&oacute;n & el contrato", recibido_en: '2026-11-29T15:00:00.000Z', frente_id: 'tanku',
  });
  assert.deepEqual(Object.keys(fila).sort(), ['asunto', 'fragmento', 'frente_id', 'hilo_id', 'mensaje_id', 'recibido_en', 'remitente_correo', 'remitente_nombre']);
  assert.ok(!JSON.stringify(fila).includes('yo@x.co'), 'nunca el destinatario');
});

test('se descartan los que ya no están sin leer en la bandeja o no tienen fecha ni id', () => {
  const n = m => normalizarCorreo({ mensaje: m, nombresDeEtiqueta: {}, reglas: [] });
  assert.equal(n(mensaje({ labelIds: ['INBOX'] })), null, 'leído');
  assert.equal(n(mensaje({ labelIds: ['UNREAD'] })), null, 'archivado');
  assert.equal(n(mensaje({ internalDate: 'x' })), null);
  assert.equal(n(mensaje({ id: '' })), null);
  assert.equal(n(null), null);
  assert.equal(n(mensaje({ payload: { headers: [] } })).asunto, '(sin asunto)');
});

test('la consulta de Gmail excluye promociones, redes y foros, y pide solo las cabeceras necesarias', () => {
  const q = consultaGmail();
  for (const parte of ['in:inbox', 'is:unread', 'newer_than:7d', '-category:promotions', '-category:social', '-category:forums']) assert.ok(q.includes(parte), parte);
  assert.deepEqual(CABECERAS, ['From', 'Subject', 'Date']);
  assert.equal(MAX_CORREOS_POR_CUENTA, 25);
});

test('solo sincronizan correos las cuentas activas que concedieron el permiso de Gmail', () => {
  assert.equal(cuentaConCorreo({ estado: 'activa', scopes: ['openid', SCOPE_CORREO] }), true);
  assert.equal(cuentaConCorreo({ estado: 'activa', scopes: ['openid'] }), false);
  assert.equal(cuentaConCorreo({ estado: 'revocada', scopes: [SCOPE_CORREO] }), false);
  assert.equal(cuentaConCorreo({ estado: 'activa', scopes: null }), false);
  assert.equal(SCOPE_CORREO, 'https://www.googleapis.com/auth/gmail.readonly');
});

test('la función de sincronización: autentica con el secreto de la base, solo lee de Gmail y no deja rastros', () => {
  const src = readFileSync(new URL('../../supabase/functions/sincronizar-correos/index.ts', import.meta.url), 'utf8');
  assert.match(src, /google_validar_sync/);
  assert.ok(src.indexOf('google_validar_sync') < src.indexOf('google_leer_token'), 'primero autentica');
  assert.match(src, /format: 'metadata'/);
  assert.match(src, /metadataHeaders/);
  assert.ok(!/format=full|format: 'full'|format: 'raw'/.test(src), 'nunca el cuerpo');
  assert.equal((src.match(/method:/g) ?? []).length, 1, 'solo el intercambio del token usa un método; Gmail solo se lee con GET');
  for (const prohibido of ['/send', '/modify', '/trash', '/delete', '/batchModify', '/drafts', '/untrash']) assert.ok(!src.includes(prohibido), prohibido);
  assert.match(src, /messages\/\$\{encodeURIComponent\(id\)\}/);
  assert.ok(!/console\./.test(src), 'sin registros que puedan filtrar contenido');
  assert.ok(!/@[a-z0-9-]+\.(com|co|net)\b/i.test(src.replace(/@supabase/g, '')), 'sin correos en el código (el repositorio es público)');
});
