import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validarEvento, inicioFin, cuerpoGoogle, choques, calendariosEscribibles, calendarioPorDefecto, horaReal, fechaReal, SCOPE_AGENDAR, MAX_DURACION,
} from '../lib/domain/eventos.js';

const HOY = '2026-11-29';

test('copias idénticas: la lógica de la pantalla y la de la función del servidor no pueden diverger', () => {
  const web = readFileSync(new URL('../lib/domain/eventos.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const fn = readFileSync(new URL('../../supabase/functions/crear-evento/evento.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(fn, web);
});

test('horas y fechas: solo valores reales', () => {
  assert.equal(horaReal('9:05'), '09:05');
  assert.equal(horaReal('15:30'), '15:30');
  for (const mala of ['24:00', '7:60', '3 pm', '', null, '15']) assert.equal(horaReal(mala), null, String(mala));
  assert.equal(fechaReal('2026-12-01'), '2026-12-01');
  for (const mala of ['2026-02-31', 'mañana', '2026-1-1', null]) assert.equal(fechaReal(mala), null, String(mala));
});

test('validarEvento: título, fecha futura, hora y duración; todo el día no pide hora', () => {
  const ok = validarEvento({ titulo: '  Reunión   con Juan ', fecha: '2026-12-01', hora: '3:00', duracion_min: 45, descripcion: ' tema: precios ' }, { hoy: HOY });
  assert.deepEqual(ok, { ok: true, evento: { titulo: 'Reunión con Juan', fecha: '2026-12-01', hora: '03:00', duracion_min: 45, todo_el_dia: false, descripcion: 'tema: precios' } });
  assert.equal(validarEvento({ titulo: 'Reunión', fecha: '2026-12-01', hora: '15:00' }, { hoy: HOY }).evento.duracion_min, 60, 'duración por defecto: 1 hora');
  assert.deepEqual(validarEvento({ titulo: 'Cumpleaños', fecha: '2026-12-05', todo_el_dia: true }, { hoy: HOY }).evento, { titulo: 'Cumpleaños', fecha: '2026-12-05', hora: null, duracion_min: null, todo_el_dia: true, descripcion: null });
  const malos = [
    [{ titulo: 'x', fecha: '2026-12-01', hora: '10:00' }, 'titulo'],
    [{ titulo: 'Reunión', fecha: '2026-02-31', hora: '10:00' }, 'fecha'],
    [{ titulo: 'Reunión', fecha: '2026-11-28', hora: '10:00' }, 'pasado'],
    [{ titulo: 'Reunión', fecha: '2026-12-01', hora: '25:00' }, 'hora'],
    [{ titulo: 'Reunión', fecha: '2026-12-01', hora: '10:00', duracion_min: 2 }, 'duracion'],
    [{ titulo: 'Reunión', fecha: '2026-12-01', hora: '10:00', duracion_min: MAX_DURACION + 1 }, 'duracion'],
    [{ titulo: 'Reunión', fecha: '2026-12-01', hora: '10:00', duracion_min: 'mucho' }, 'duracion'],
    [{ titulo: 'Reunión', fecha: '2026-11-29', hora: '08:00', ahora: '10:30' }, 'pasado'],
  ];
  for (const [e, error] of malos) assert.deepEqual(validarEvento(e, { hoy: HOY }), { ok: false, error }, JSON.stringify(e));
  assert.equal(validarEvento({ titulo: 'Reunión', fecha: '2026-11-29', hora: '11:00', ahora: '10:30' }, { hoy: HOY }).ok, true, 'hoy más tarde sí');
});

test('inicio y fin con el desfase de Bogotá, incluso si cruza la medianoche', () => {
  assert.deepEqual(inicioFin({ fecha: '2026-12-01', hora: '15:00', duracion_min: 90 }), { inicio: '2026-12-01T15:00:00-05:00', fin: '2026-12-01T16:30:00-05:00' });
  assert.deepEqual(inicioFin({ fecha: '2026-12-31', hora: '23:30', duracion_min: 60 }), { inicio: '2026-12-31T23:30:00-05:00', fin: '2027-01-01T00:30:00-05:00' });
});

test('cuerpo para Google: sin invitados, sin videollamada, con zona y marca de origen; todo el día termina al día siguiente', () => {
  const c = cuerpoGoogle({ titulo: 'Reunión', fecha: '2026-12-01', hora: '15:00', duracion_min: 60, todo_el_dia: false, descripcion: 'Tema' });
  assert.deepEqual(c, {
    summary: 'Reunión', description: 'Tema', extendedProperties: { private: { origen: 'lumora' } },
    start: { dateTime: '2026-12-01T15:00:00-05:00', timeZone: 'America/Bogota' }, end: { dateTime: '2026-12-01T16:00:00-05:00', timeZone: 'America/Bogota' },
  });
  assert.ok(!('attendees' in c) && !('conferenceData' in c));
  const d = cuerpoGoogle({ titulo: 'Feriado', fecha: '2026-12-08', todo_el_dia: true, descripcion: null });
  assert.deepEqual(d.start, { date: '2026-12-08' });
  assert.deepEqual(d.end, { date: '2026-12-09' });
  assert.ok(!('description' in d));
});

test('choques: se cruzan solo los eventos con hora que se traslapan; los de todo el día y los que terminan justo al empezar no cuentan', () => {
  const nuevo = { fecha: '2026-12-01', hora: '15:00', duracion_min: 60, todo_el_dia: false };
  const dia = [
    { titulo: 'A', inicio: '2026-12-01T14:30:00-05:00', fin: '2026-12-01T15:30:00-05:00' },
    { titulo: 'B', inicio: '2026-12-01T16:00:00-05:00', fin: '2026-12-01T17:00:00-05:00' },
    { titulo: 'C', inicio: '2026-12-01T14:00:00-05:00', fin: '2026-12-01T15:00:00-05:00' },
    { titulo: 'D todo el día', inicio: '2026-12-01T00:00:00-05:00', fin: '2026-12-02T00:00:00-05:00' },
    { titulo: 'E sin fin', inicio: '2026-12-01T15:20:00-05:00', fin: null },
  ];
  assert.deepEqual(choques(nuevo, dia).map(x => x.titulo), ['A', 'E sin fin']);
  assert.deepEqual(choques({ ...nuevo, todo_el_dia: true }, dia), []);
  assert.deepEqual(choques(nuevo, null), []);
});

test('calendarios escribibles: solo activos de cuentas activas con el permiso de agendar; el calendario por defecto sigue al frente', () => {
  const cuentas = [{ id: 'c1', estado: 'activa', scopes: ['openid', SCOPE_AGENDAR] }, { id: 'c2', estado: 'activa', scopes: ['openid', 'https://www.googleapis.com/auth/calendar.events.readonly'] }, { id: 'c3', estado: 'revocada', scopes: [SCOPE_AGENDAR] }];
  const fuentes = [
    { calendario_id: 'k1', nombre: 'Personal', frente_id: 'personal', estado: 'activa', cuenta_id: 'c1' },
    { calendario_id: 'k2', nombre: 'Tanku', frente_id: 'tanku', estado: 'activa', cuenta_id: 'c1' },
    { calendario_id: 'k3', nombre: 'Solo lectura', frente_id: 'tanku', estado: 'activa', cuenta_id: 'c2' },
    { calendario_id: 'k4', nombre: 'Cuenta caída', frente_id: null, estado: 'activa', cuenta_id: 'c3' },
    { calendario_id: 'k5', nombre: 'Pausado', frente_id: null, estado: 'pausada', cuenta_id: 'c1' },
    { calendario_id: 'k6', nombre: 'Sin cuenta', frente_id: null, estado: 'activa', cuenta_id: null },
  ];
  const e = calendariosEscribibles(fuentes, cuentas);
  assert.deepEqual(e.map(x => x.calendario_id), ['k1', 'k2']);
  assert.equal(calendarioPorDefecto(e, 'tanku').calendario_id, 'k2');
  assert.equal(calendarioPorDefecto(e, 'salud').calendario_id, 'k1');
  assert.equal(calendarioPorDefecto([], 'tanku'), null);
  assert.deepEqual(calendariosEscribibles(null, null), []);
});

test('la función crear-evento: exige sesión y permiso, valida igual que la pantalla y solo hace events.insert sin invitados ni avisos', () => {
  const src = readFileSync(new URL('../../supabase/functions/crear-evento/index.ts', import.meta.url), 'utf8');
  assert.match(src, /admin\.auth\.getUser\(jwt\)/);
  assert.match(src, /sin_sesion/);
  assert.match(src, /validarEvento\(/);
  assert.match(src, /\.eq\('user_id', userId\)/, 'el calendario tiene que ser del usuario');
  assert.match(src, /SCOPE_AGENDAR/);
  assert.match(src, /sendUpdates=none/);
  assert.ok(src.indexOf('getUser(jwt)') < src.indexOf('google_leer_token'), 'primero la sesión, después el token');
  assert.equal((src.match(/method: '/g) ?? []).length, 2, 'solo el token y el insert usan método');
  assert.ok(!/method: '(PUT|PATCH|DELETE)'|\/move|attendees|conferenceData|console\./.test(src), 'sin mover, borrar, invitar ni registros');
  assert.ok(!/from\('(?!calendarios_fuente|google_cuentas|agenda_hoy)/.test(src), 'solo toca esas tres tablas');
});

test('Conexiones: agendar es opcional por cuenta y reconectar conserva lo que la cuenta ya tenía', async () => {
  const c = await import('../lib/domain/conexiones.js');
  const SC_LEER = 'https://www.googleapis.com/auth/calendar.events.readonly', SC_GMAIL = 'https://www.googleapis.com/auth/gmail.readonly';
  assert.deepEqual(c.scopesDeConexion(), ['openid', 'email', SC_LEER]);
  assert.deepEqual(c.scopesDeConexion({ agendar: true }), ['openid', 'email', SCOPE_AGENDAR], 'escribir incluye leer: reemplaza al de solo lectura');
  assert.deepEqual(c.scopesDeConexion({ correo: true, agendar: true }), ['openid', 'email', SCOPE_AGENDAR, SC_GMAIL]);
  const base = { clientId: 'id', supabaseUrl: 'https://x.supabase.co', nonce: 'n' };
  const scope = o => new URL(c.urlAutorizacionGoogle({ ...base, ...o })).searchParams.get('scope');
  assert.ok(!scope({}).includes('calendar.events '), 'por defecto no se pide escribir');
  assert.ok(scope({ agendar: true }).split(' ').includes(SCOPE_AGENDAR));
  assert.ok(!scope({ agendar: 'true' }).split(' ').includes(SCOPE_AGENDAR), 'solo un true real activa el permiso');
  assert.equal(c.enlaceConectar('a@x.co', { correo: true, agendar: true }), '/api/google/conectar?cuenta=a%40x.co&correo=1&agendar=1');
  assert.equal(c.enlaceConectar('a@x.co'), '/api/google/conectar?cuenta=a%40x.co');
  assert.equal(c.enlaceConectar(null), '/api/google/conectar');
  const lista = c.cuentasConEstado({ cuentas: [{ id: 'c1', email: 'a@x.co', estado: 'activa', scopes: [SCOPE_AGENDAR] }, { id: 'c2', email: 'b@x.co', estado: 'activa', scopes: [SC_LEER] }], fuentes: [{ cuenta: 'z@x.co', calendario_id: 'k', nombre: 'K' }] });
  assert.deepEqual(lista.map(x => [x.email, x.agendar.activo]), [['a@x.co', true], ['b@x.co', false], ['z@x.co', false]]);
  const oauth = readFileSync(new URL('../../supabase/functions/google-oauth/index.ts', import.meta.url), 'utf8');
  assert.match(oauth, /!scopes\.includes\(SCOPE_EVENTOS\) && !scopes\.includes\(SCOPE_AGENDAR\)/, 'acepta el permiso de leer o el de escribir');
  const panel = readFileSync(new URL('../components/conexiones/ConexionesPanel.js', import.meta.url), 'utf8');
  assert.equal((panel.match(/enlaceConectar\(/g) ?? []).length, 4, 'los 4 enlaces de conectar conservan los demás permisos');
  assert.ok(!/\/api\/google\/conectar\?/.test(panel), 'ningún enlace armado a mano');
});

test('Lu: proponer_evento solo propone, avisa choques, respeta el permiso de agendar y no agenda en el pasado', async () => {
  const { ejecutarHerramienta } = await import('../lib/asistente/herramientas.js');
  const tablas = (extra = {}) => ({
    calendarios_fuente: [{ calendario_id: 'k1', nombre: 'Personal', frente_id: 'personal', estado: 'activa', cuenta_id: 'c1' }],
    google_cuentas: [{ id: 'c1', estado: 'activa', scopes: [SCOPE_AGENDAR] }],
    agenda_hoy: [{ inicio: '2026-12-01T15:30:00-05:00', fin: '2026-12-01T16:30:00-05:00', titulo: 'Seguimiento' }],
    ...extra,
  });
  const ctxDe = (t, eventos) => ({
    supabase: { from: tabla => { const api = new Proxy({}, { get(_, p) { if (p === 'then') return (res, rej) => Promise.resolve({ data: t[tabla] ?? [], error: null }).then(res, rej); return () => api; } }); return api; } },
    hoy: '2026-11-29', ahoraMs: Date.parse('2026-11-29T15:00:00Z'), excluidos: [], nombreFrente: s => s, emitir: e => eventos.push(e),
  });
  const pedido = { titulo: 'Reunión con Juan', fecha: '2026-12-01', hora: '15:00', duracion_min: 60, todo_el_dia: false, descripcion: null, frente: 'personal' };

  const eventos = [];
  const r = await ejecutarHerramienta('proponer_evento', pedido, ctxDe(tablas(), eventos));
  assert.equal(r.esError, false);
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0].tipo, 'propuesta_evento');
  assert.deepEqual(eventos[0].evento, { titulo: 'Reunión con Juan', fecha: '2026-12-01', hora: '15:00', duracion_min: 60, todo_el_dia: false, descripcion: null });
  assert.deepEqual(eventos[0].choques.map(c => c.titulo), ['Seguimiento']);
  assert.deepEqual(JSON.parse(r.contenido).se_cruza_con, ['Seguimiento']);
  assert.match(JSON.parse(r.contenido).detalle, /no lo des por hecho/);

  const sin = [];
  const sinPermiso = await ejecutarHerramienta('proponer_evento', pedido, ctxDe(tablas({ google_cuentas: [{ id: 'c1', estado: 'activa', scopes: ['openid'] }] }), sin));
  assert.equal(sinPermiso.esError, true);
  assert.match(sinPermiso.contenido, /Activar agendar/);
  assert.equal(sin.length, 0, 'sin permiso no hay tarjeta');

  const pasado = await ejecutarHerramienta('proponer_evento', { ...pedido, fecha: '2026-11-20' }, ctxDe(tablas(), sin));
  assert.equal(pasado.esError, true);
  assert.equal(sin.length, 0, 'en el pasado no hay tarjeta');
  assert.equal((await ejecutarHerramienta('proponer_evento', { ...pedido, hora: '99:00' }, ctxDe(tablas(), sin))).esError, true);

  const src = readFileSync(new URL('../lib/asistente/herramientas.js', import.meta.url), 'utf8');
  assert.ok(!/\.(insert|update|delete|upsert|rpc)\(|functions\.invoke|googleapis/.test(src), 'la herramienta no escribe ni habla con Google: solo propone');
});

test('Home y Lu crean eventos solo por la función del servidor (nunca llaman a Google desde el navegador) y la pantalla avisa choques sin bloquear', () => {
  const form = readFileSync(new URL('../components/home/NuevoEvento.js', import.meta.url), 'utf8');
  assert.match(form, /functions\.invoke\('crear-evento'/);
  assert.ok(!/googleapis|fetch\(/.test(form), 'nada de llamar a Google desde el navegador');
  assert.match(form, /choques\(/);
  assert.match(form, /Se cruza con/);
  assert.match(form, /no se invita a nadie ni se envía ningún correo/);
  const agenda = readFileSync(new URL('../components/home/AgendaHoy.js', import.meta.url), 'utf8');
  assert.match(agenda, /\+ Nuevo evento/);
  const tarjetas = readFileSync(new URL('../components/shell/TarjetasLu.js', import.meta.url), 'utf8');
  assert.match(tarjetas, /export function TarjetaEvento/);
  assert.ok(!/googleapis/.test(tarjetas), 'la tarjeta de Lu no llama a Google');
  assert.deepEqual([...tarjetas.matchAll(/functions\.invoke\('([^']+)'/g)].map(m => m[1]), ['gestionar-correo', 'gestionar-correo'], 'solo la función de correo (borrador y papelera), nunca crear eventos por su cuenta');
});
