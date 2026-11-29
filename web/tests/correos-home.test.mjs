import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { estadoCorreos, correosVisibles, cuentasConCorreo, SCOPE_CORREO } from '../lib/domain/correos.js';
import { cuentasConEstado, urlAutorizacionGoogle, scopesDeConexion, SCOPE_EVENTOS } from '../lib/domain/conexiones.js';

const AHORA = Date.parse('2026-11-29T18:00:00Z');
const hace = h => new Date(AHORA - h * 3600000).toISOString();
const cuenta = (id, scopes = ['openid', SCOPE_EVENTOS, SCOPE_CORREO], estado = 'activa') => ({ id, estado, scopes });
const fila = (id, h, extra = {}) => ({ id, cuenta_id: 'c1', remitente_nombre: 'Ana', asunto: `Asunto ${id}`, recibido_en: hace(h), frente_id: null, ...extra });

test('sin cuentas con Gmail activado, el vacío es «no conectada», nunca «bandeja al día»', () => {
  assert.equal(estadoCorreos({ filas: [], cuentas: [cuenta('c1', ['openid', SCOPE_EVENTOS])], estados: [], ahoraMs: AHORA }).estado, 'no_conectada');
  assert.equal(estadoCorreos({ filas: [], cuentas: [], estados: [], ahoraMs: AHORA }).estado, 'no_conectada');
  assert.equal(estadoCorreos({ filas: [], cuentas: [cuenta('c1', [SCOPE_CORREO], 'revocada')], estados: [], ahoraMs: AHORA }).estado, 'no_conectada');
});

test('con Gmail activado pero sin ninguna sincronización todavía, no se afirma nada', () => {
  const r = estadoCorreos({ filas: [], cuentas: [cuenta('c1')], estados: [], ahoraMs: AHORA });
  assert.equal(r.estado, 'no_conectada');
  assert.equal(r.sinSincronizar, true);
});

test('sincronización reciente: con correos «datos», sin correos «sin_registros»; vieja: «desactualizada» o «datos» vencidos', () => {
  const est = h => [{ cuenta_id: 'c1', ultima_sincronizacion: hace(h), ultimo_error: null }];
  assert.equal(estadoCorreos({ filas: [], cuentas: [cuenta('c1')], estados: est(2), ahoraMs: AHORA }).estado, 'sin_registros');
  assert.equal(estadoCorreos({ filas: [fila(1, 1)], cuentas: [cuenta('c1')], estados: est(2), ahoraMs: AHORA }).estado, 'datos');
  assert.equal(estadoCorreos({ filas: [], cuentas: [cuenta('c1')], estados: est(20), ahoraMs: AHORA }).estado, 'desactualizada');
  const vieja = estadoCorreos({ filas: [fila(1, 1)], cuentas: [cuenta('c1')], estados: est(20), ahoraMs: AHORA });
  assert.deepEqual([vieja.estado, vieja.vencida], ['datos', true]);
});

test('un error de lectura nunca se vuelve vacío; los errores por cuenta se cuentan', () => {
  assert.equal(estadoCorreos({ filas: [], cuentas: [cuenta('c1')], estados: [], error: true, ahoraMs: AHORA }).estado, 'error');
  assert.equal(estadoCorreos({ filas: null, cuentas: [cuenta('c1')], estados: [], ahoraMs: AHORA }).estado, 'error');
  const r = estadoCorreos({ filas: [fila(1, 1)], cuentas: [cuenta('c1'), cuenta('c2')], estados: [
    { cuenta_id: 'c1', ultima_sincronizacion: hace(1), ultimo_error: null }, { cuenta_id: 'c2', ultima_sincronizacion: hace(30), ultimo_error: 'gmail_http_403' }], ahoraMs: AHORA });
  assert.deepEqual([r.activadas, r.conError, r.vencida], [2, 1, false], 'la última sincronización es la más reciente de las cuentas');
});

test('la lista muestra los más recientes primero, limitada, con cuántos quedaron fuera y filtro por frente', () => {
  const filas = [fila('a', 5), fila('b', 1), fila('c', 3), fila('d', 2, { frente_id: 'tanku' }), fila('e', 4), fila('f', 6), fila('g', 7)];
  const v = correosVisibles(filas);
  assert.deepEqual(v.items.map(c => c.id), ['b', 'd', 'c', 'e', 'a']);
  assert.deepEqual([v.mas, v.total], [2, 7]);
  assert.deepEqual(correosVisibles(filas, { frenteId: 'tanku' }).items.map(c => c.id), ['d']);
  assert.deepEqual(correosVisibles(null), { items: [], mas: 0, total: 0 });
  assert.equal(cuentasConCorreo([cuenta('c1'), cuenta('c2', ['openid'])]).length, 1);
});

test('Conexiones: el permiso de Gmail es opcional por cuenta y se pide solo si se activa', () => {
  assert.ok(!scopesDeConexion().includes(SCOPE_CORREO));
  assert.ok(scopesDeConexion({ correo: true }).includes(SCOPE_CORREO) && scopesDeConexion({ correo: true }).includes(SCOPE_EVENTOS));
  const base = { clientId: 'id', supabaseUrl: 'https://x.supabase.co', nonce: 'n' };
  assert.ok(!new URL(urlAutorizacionGoogle(base)).searchParams.get('scope').includes('gmail'));
  assert.ok(new URL(urlAutorizacionGoogle({ ...base, correo: true })).searchParams.get('scope').includes(SCOPE_CORREO));
  assert.ok(!new URL(urlAutorizacionGoogle({ ...base, correo: 'true' })).searchParams.get('scope').includes('gmail'), 'solo un true real activa el permiso');
  const lista = cuentasConEstado({ cuentas: [{ id: 'c1', email: 'a@x.co', estado: 'activa', scopes: [SCOPE_CORREO] }, { id: 'c2', email: 'b@x.co', estado: 'activa', scopes: ['openid'] }], fuentes: [],
    correos: [{ cuenta_id: 'c1', ultima_sincronizacion: '2026-11-29T12:00:00Z', ultimo_error: null }, { cuenta_id: 'c2', ultima_sincronizacion: '2026-11-29T12:00:00Z', ultimo_error: 'x' }] });
  const [a, b] = lista;
  assert.deepEqual([a.correo.activo, a.correo.ultimaSincronizacion], [true, '2026-11-29T12:00:00Z']);
  assert.deepEqual([b.correo.activo, b.correo.ultimaSincronizacion, b.correo.error], [false, null, null], 'sin permiso no se muestran datos de correos');
});

test('Home: los correos salen de correos_recientes (no de la tabla antigua) y el componente no inventa «bandeja limpia»', () => {
  const pagina = readFileSync(new URL('../app/(app)/page.js', import.meta.url), 'utf8');
  assert.ok(pagina.includes("from('correos_recientes')") && !pagina.includes("from('correos_hoy')"));
  const card = readFileSync(new URL('../components/home/CorreosHoy.js', import.meta.url), 'utf8');
  assert.match(card, /Esto no significa que no tengas correos/);
  assert.match(card, /no sabemos si tienes correos/);
  const prior = readFileSync(new URL('../components/home/HoyPrioridades.js', import.meta.url), 'utf8');
  assert.ok(!prior.includes('Correos para revisar'), 'la lista antigua ya no está en Hoy');
});
