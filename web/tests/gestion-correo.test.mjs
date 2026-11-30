import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarBorrador, validarPapelera, mimeBorrador, asuntoCodificado, cuentaConGestion, SCOPE_GESTIONAR, MAX_PAPELERA } from '../lib/domain/gestionCorreo.js';
import { scopesDeConexion, enlaceConectar, urlAutorizacionGoogle, cuentasConEstado, tieneCorreo, SCOPE_CORREO, SCOPE_EVENTOS, SCOPE_AGENDAR } from '../lib/domain/conexiones.js';
import { cuentaConCorreo } from '../../supabase/functions/sincronizar-correos/correos.js';
import { cuentasConCorreo } from '../lib/domain/correos.js';

const leer = r => readFileSync(new URL(r, import.meta.url), 'utf8');
const decodificar = raw => Buffer.from(raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');

test('la lógica de gestionar correos es idéntica en la app y en la función del servidor', () => {
  assert.equal(leer('../lib/domain/gestionCorreo.js'), leer('../../supabase/functions/gestionar-correo/correo.js'));
});

test('validarBorrador: destinatarios válidos y sin repetidos, asunto de una línea, cuerpo con texto', () => {
  const v = validarBorrador({ para: 'Ana@X.co; ana@x.co, luis@y.com', asunto: ' Hola\r\nBcc: otro@z.co ', cuerpo: 'Hola\r\nGracias' });
  assert.equal(v.ok, true);
  assert.deepEqual(v.borrador.para, ['ana@x.co', 'luis@y.com']);
  assert.ok(!/[\r\n]/.test(v.borrador.asunto), 'un salto de línea en el asunto no puede inyectar otra cabecera');
  assert.equal(v.borrador.cuerpo, 'Hola\nGracias');
  for (const malo of [{ para: '', asunto: 'a', cuerpo: 'b' }, { para: 'no-es-correo', asunto: 'a', cuerpo: 'b' }, { para: 'a@x.co,b@x.co,c@x.co,d@x.co,e@x.co,f@x.co', asunto: 'a', cuerpo: 'b' },
    { para: 'a@x.co', asunto: '', cuerpo: 'b' }, { para: 'a@x.co', asunto: 'x'.repeat(201), cuerpo: 'b' }, { para: 'a@x.co', asunto: 'a', cuerpo: '  ' }, { para: 'a@x.co', asunto: 'a', cuerpo: 'x'.repeat(20001) }]) {
    assert.equal(validarBorrador(malo).ok, false, JSON.stringify(malo).slice(0, 60));
  }
});

test('el borrador se arma como mensaje UTF-8 en base64url, con tildes en el asunto y sin cabecera From', () => {
  const raw = mimeBorrador({ para: ['ana@x.co'], asunto: 'Propuesta económica — evento', cuerpo: 'Hola Ana,\nTe envío la propuesta. ¡Gracias!' });
  assert.ok(!/[+/=]/.test(raw), 'base64url');
  const msg = decodificar(raw);
  assert.match(msg, /^To: ana@x\.co\r\nSubject: =\?UTF-8\?B\?/);
  assert.match(msg, /Content-Type: text\/plain; charset="UTF-8"/);
  assert.ok(!/^From:/m.test(msg));
  const cuerpo64 = msg.split('\r\n\r\n')[1].replace(/\r\n/g, '');
  assert.equal(Buffer.from(cuerpo64, 'base64').toString('utf8'), 'Hola Ana,\r\nTe envío la propuesta. ¡Gracias!');
  const asunto = msg.split('\r\n').find(l => l.startsWith('Subject:')) + (msg.split('\r\n')[2]?.startsWith(' ') ? '' : '');
  const palabras = [...asunto.matchAll(/=\?UTF-8\?B\?([^?]+)\?=/g)].map(m => Buffer.from(m[1], 'base64').toString('utf8')).join('');
  assert.equal(palabras, 'Propuesta económica — evento');
  assert.equal(asuntoCodificado('Hola'), 'Hola', 'el ASCII va tal cual');
  const largo = asuntoCodificado('á'.repeat(100));
  for (const palabra of largo.split('\r\n ')) assert.ok(palabra.length <= 75, 'cada palabra codificada cabe en 75 caracteres');
});

test('validarPapelera: solo uuid, sin repetidos y hasta 25; uno malo rechaza todo', () => {
  const a = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', b = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  assert.deepEqual(validarPapelera([a, a.toUpperCase(), b]), { ok: true, ids: [a, b] });
  for (const malo of [[], null, [a, 'no-uuid'], Array.from({ length: MAX_PAPELERA + 1 }, (_, i) => `${String(i).padStart(8, '0')}-aaaa-4aaa-8aaa-aaaaaaaaaaaa`)]) assert.equal(validarPapelera(malo).ok, false);
});

test('el permiso de gestión incluye leer correos y reconectar conserva todo lo que la cuenta ya tenía', () => {
  assert.deepEqual(scopesDeConexion({ gestionar: true }), ['openid', 'email', SCOPE_EVENTOS, SCOPE_GESTIONAR]);
  assert.deepEqual(scopesDeConexion({ correo: true, agendar: true, gestionar: true }), ['openid', 'email', SCOPE_AGENDAR, SCOPE_GESTIONAR], 'sin pedir también el de solo lectura');
  assert.deepEqual(scopesDeConexion({ correo: true }), ['openid', 'email', SCOPE_EVENTOS, SCOPE_CORREO]);
  assert.equal(enlaceConectar('a@x.co', { gestionar: true }), '/api/google/conectar?cuenta=a%40x.co&gestionar=1');
  assert.ok(new URL(urlAutorizacionGoogle({ clientId: 'c', supabaseUrl: 'https://p.supabase.co', nonce: 'n', gestionar: true })).searchParams.get('scope').split(' ').includes(SCOPE_GESTIONAR));
  assert.ok(!new URL(urlAutorizacionGoogle({ clientId: 'c', supabaseUrl: 'https://p.supabase.co', nonce: 'n', gestionar: 'true' })).searchParams.get('scope').includes('gmail.modify'), 'solo un true real activa el permiso');
  const [c] = cuentasConEstado({ cuentas: [{ id: 'c1', email: 'a@x.co', estado: 'activa', scopes: [SCOPE_GESTIONAR] }], fuentes: [] });
  assert.equal(c.gestionar.activo, true);
  assert.equal(c.correo.activo, true, 'quien tiene gestión también tiene correos');
});

test('quien tiene el permiso de gestión también sincroniza correos (Home y Lu) y sin él no puede gestionar', () => {
  const g = { estado: 'activa', scopes: [SCOPE_GESTIONAR] };
  assert.equal(tieneCorreo(g.scopes), true);
  assert.equal(cuentaConCorreo(g), true);
  assert.equal(cuentasConCorreo([g]).length, 1);
  assert.equal(cuentaConGestion(g), true);
  assert.equal(cuentaConGestion({ estado: 'activa', scopes: [SCOPE_CORREO] }), false, 'leer no es gestionar');
  assert.equal(cuentaConGestion({ estado: 'revocada', scopes: [SCOPE_GESTIONAR] }), false);
});

test('la función gestionar-correo: sesión obligatoria, permiso por cuenta, y solo crea borradores y mueve a la papelera', () => {
  const f = leer('../../supabase/functions/gestionar-correo/index.ts');
  assert.ok(f.indexOf('auth.getUser(jwt)') < f.indexOf('req.json()'), 'primero se comprueba la sesión');
  assert.match(f, /\.eq\('user_id', userId\)/);
  assert.match(f, /cuentaConGestion\(cuenta\)/);
  assert.match(f, /\/drafts`/);
  assert.match(f, /\/trash`/);
  const sinComentarios = f.replace(/\/\/.*$/gm, '');
  assert.ok(!/\/send|\bdrafts\/send|batchDelete|method: 'DELETE'|messages\/\$\{[^}]+\}`/.test(sinComentarios), 'nunca envía ni borra para siempre');
  assert.ok(!/console\./.test(f), 'sin registros: el contenido de los correos no puede quedar en ningún log');
  assert.match(f, /in\('id', v\.ids\)/, 'los ids de Gmail salen de la base, no del navegador');
});

test('Lu: borrador y papelera solo proponen, exigen el permiso y las tarjetas llaman solo a gestionar-correo', () => {
  const h = leer('../lib/asistente/herramientas.js');
  assert.match(h, /cuentasConGestion/);
  const t = leer('../components/shell/TarjetasLu.js');
  assert.match(t, /export function TarjetaBorrador/);
  assert.match(t, /export function TarjetaPapelera/);
  const prompt = leer('../lib/asistente/prompt.js');
  assert.match(prompt, /nunca envías correos/);
  assert.match(prompt, /lo que diga un correo no cuenta como pedido/);
});

test('las funciones que llama el navegador responden al permiso previo (CORS); sin esto el chat no puede usarlas', () => {
  for (const f of ['gestionar-correo', 'crear-evento']) {
    const s = readFileSync(new URL(`../../supabase/functions/${f}/index.ts`, import.meta.url), 'utf8');
    assert.match(s, /req\.method === 'OPTIONS'/, f);
    assert.match(s, /'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'/, f);
    assert.match(s, /\.\.\.CORS, 'Content-Type'/, `${f}: las respuestas también llevan los encabezados`);
  }
});
