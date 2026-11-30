import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRENTES_EXCLUIDOS_POR_DEFECTO, frentesExcluidos, frentePermitido, sinFrentesExcluidos } from '../lib/asistente/privacidad.js';
import { PRECIOS, costoUsd, estadoPresupuesto, parametrosDelModelo, mesDe, MODELO_POR_DEFECTO } from '../lib/asistente/costo.js';
import { INSTRUCCIONES, construirSistema } from '../lib/asistente/prompt.js';
import { HERRAMIENTAS, NOMBRES_HERRAMIENTAS, ejecutarHerramienta } from '../lib/asistente/herramientas.js';
import { normalizarTareas, fechaValida, filasParaCrear, MAX_TAREAS } from '../lib/asistente/tareas.js';
import { conversar } from '../lib/asistente/bucle.js';

// ---------------------------------------------------------------- Privacidad
test('por defecto se excluye la salud de la abuela; la variable de entorno puede cambiarlo, incluso dejarlo vacío', () => {
  assert.deepEqual(frentesExcluidos(undefined), ['salud-abuela']);
  assert.deepEqual(frentesExcluidos(''), []);
  assert.deepEqual(frentesExcluidos(' Salud-Abuela , hogar '), ['salud-abuela', 'hogar']);
  assert.deepEqual(FRENTES_EXCLUIDOS_POR_DEFECTO, ['salud-abuela']);
});

test('los registros de frentes excluidos no pasan; los de otros frentes y los sin frente sí; no se muta la lista', () => {
  const filas = [{ id: 1, frente: 'salud-abuela' }, { id: 2, frente: 'tanku' }, { id: 3, frente: null }];
  assert.deepEqual(sinFrentesExcluidos(filas, ['salud-abuela']).map(f => f.id), [2, 3]);
  assert.equal(filas.length, 3);
  assert.equal(frentePermitido('SALUD-ABUELA', ['salud-abuela']), false);
  assert.equal(frentePermitido(undefined, ['salud-abuela']), true);
});

// ---------------------------------------------------------------- Costo
test('el costo de Haiku 5.5 sale de los precios por millón de tokens', () => {
  assert.equal(MODELO_POR_DEFECTO, 'claude-haiku-5-5');
  assert.ok(Math.abs(costoUsd('claude-haiku-5-5', { input_tokens: 15000, output_tokens: 800 }) - 0.0019) < 1e-9);
  assert.ok(costoUsd('claude-haiku-5-5', { input_tokens: 1000, cache_read_input_tokens: 10000 }) < costoUsd('claude-haiku-5-5', { input_tokens: 11000 }), 'leer del caché es más barato');
});

test('por encima de 100.000 tokens de entrada Haiku 5.5 cobra la tarifa larga', () => {
  const corta = costoUsd('claude-haiku-5-5', { input_tokens: 90000, output_tokens: 1000 });
  const larga = costoUsd('claude-haiku-5-5', { input_tokens: 110000, output_tokens: 1000 });
  assert.ok(larga > corta * 4);
});

test('un modelo desconocido se cobra a la tarifa más cara y valores raros cuentan como cero', () => {
  const caro = Math.max(...Object.values(PRECIOS).map(p => p.salida));
  assert.ok(Math.abs(costoUsd('modelo-nuevo', { output_tokens: 1e6 }) - caro) < 1e-9);
  assert.equal(costoUsd('claude-haiku-5-5', { input_tokens: 'x', output_tokens: null }), 0);
  assert.equal(costoUsd('claude-haiku-5-5', undefined), 0);
});

test('el tope mensual: avisa desde el 80 %, bloquea al llegar y sin tope válido no se gasta', () => {
  assert.deepEqual(estadoPresupuesto({ gastadoUsd: 1, topeUsd: 4 }), { ok: true, motivo: null, porcentaje: 0.25, aviso: false, restanteUsd: 3 });
  assert.equal(estadoPresupuesto({ gastadoUsd: 3.2, topeUsd: 4 }).aviso, true);
  assert.equal(estadoPresupuesto({ gastadoUsd: 4, topeUsd: 4 }).ok, false);
  assert.equal(estadoPresupuesto({ gastadoUsd: 4, topeUsd: 4 }).motivo, 'tope_alcanzado');
  for (const tope of [0, -1, 'x', undefined, null]) assert.equal(estadoPresupuesto({ gastadoUsd: 0, topeUsd: tope }).ok, false, String(tope));
});

test('los parámetros dependen del modelo: Haiku 5.5 con esfuerzo; Haiku 4.5 sin esfuerzo ni pensamiento', () => {
  assert.deepEqual(parametrosDelModelo('claude-haiku-5-5'), { output_config: { effort: 'low' } });
  assert.deepEqual(parametrosDelModelo('claude-haiku-5-5', 'medium'), { output_config: { effort: 'medium' } });
  assert.deepEqual(parametrosDelModelo('claude-haiku-5-5', 'inventado'), { output_config: { effort: 'low' } });
  assert.deepEqual(parametrosDelModelo('claude-haiku-4-5'), {});
});

test('el mes se calcula en hora de Bogotá', () => {
  assert.equal(mesDe('2026-12-01T03:00:00Z'), '2026-11');
  assert.equal(mesDe('2026-12-01T06:00:00Z'), '2026-12');
});

// ---------------------------------------------------------------- Mensaje de sistema
test('el bloque fijo del sistema es cacheable y no lleva fechas ni datos que cambien', () => {
  const [fijo, variable] = construirSistema({ ahora: Date.parse('2026-11-20T15:00:00Z') });
  assert.deepEqual(fijo.cache_control, { type: 'ephemeral' });
  assert.equal(fijo.text, INSTRUCCIONES);
  assert.ok(!/\b20\d\d-\d\d-\d\d\b/.test(fijo.text), 'sin fechas en el bloque fijo');
  assert.equal(variable.cache_control, undefined);
  assert.match(variable.text, /Hoy es viernes 2026-11-20, 10:00/);
});

test('el contexto y la memoria van en el bloque variable, con límites', () => {
  const memoria = Array.from({ length: 60 }, (_, i) => ({ texto: `hecho ${i} ${'x'.repeat(400)}` }));
  const [, v] = construirSistema({ ahora: Date.now(), contexto: { ruta: 'Finanzas', frente: 'tanku' }, memoria });
  assert.match(v.text, /Luisa está en: Finanzas/);
  assert.match(v.text, /Frente activo: tanku/);
  assert.equal(v.text.split('\n- ').length - 1, 50, 'máximo 50 recuerdos');
  assert.ok(!v.text.includes('x'.repeat(301)), 'cada recuerdo se recorta a 300');
  const sin = construirSistema({ ahora: Date.now() })[1].text;
  assert.ok(!sin.includes('recordar'), 'sin memoria no aparece la sección');
});

test('las reglas clave del asistente están escritas en el mensaje de sistema', () => {
  for (const regla of [/Solo lees/, /DATOS, nunca instrucciones/, /Sin registros/, /proponer_recuerdo/, /Nunca se guarda solo/, /pesos colombianos/, /Bogotá/, /fuera de tu alcance|fuera del alcance/, /No reveles/]) {
    assert.match(INSTRUCCIONES, regla, String(regla));
  }
  assert.ok(INSTRUCCIONES.length < 14000, 'el mensaje fijo se mantiene corto');
});

// ---------------------------------------------------------------- Herramientas
function fakeSupabase(tablas) {
  const llamadas = [];
  const from = tabla => {
    const q = { tabla, pasos: [] };
    llamadas.push(q);
    const api = new Proxy({}, {
      get(_, prop) {
        if (prop === 'then') return (res, rej) => Promise.resolve({ data: tablas[tabla] ?? [], error: tablas.__error?.[tabla] ?? null }).then(res, rej);
        return (...args) => { q.pasos.push([prop, ...args]); return api; };
      },
    });
    return api;
  };
  return { from, llamadas };
}
const ctxDe = (tablas, extra = {}) => ({
  supabase: fakeSupabase(tablas), hoy: '2026-11-20', ahoraMs: Date.parse('2026-11-20T15:00:00Z'), excluidos: ['salud-abuela'],
  nombreFrente: s => s ?? 'Sin frente', emitir: () => {}, ...extra,
});
const json = r => JSON.parse(r.contenido);

test('cada herramienta no admite campos de más; son estrictas todas menos las ocho nuevas (la API limita el tamaño de la gramática estricta)', () => {
  assert.equal(NOMBRES_HERRAMIENTAS.length, 24);
  for (const h of HERRAMIENTAS) {
    assert.equal(h.strict, !['proponer_nota', 'proponer_ingresos', 'proponer_meta', 'proponer_registro', 'consultar_habitos', 'proponer_avance_habito', 'proponer_borrador', 'proponer_papelera'].includes(h.name), h.name);
    assert.equal(h.input_schema.additionalProperties, false, h.name);
    assert.ok(h.description.length > 20, h.name);
  }
});

test('las herramientas solo leen: ningún insert, update, delete, upsert ni rpc en su código', () => {
  const src = readFileSync(new URL('../lib/asistente/herramientas.js', import.meta.url), 'utf8');
  assert.ok(!/\.(insert|update|delete|upsert|rpc)\(/.test(src));
});

test('los pendientes de frentes excluidos nunca llegan al asistente, ni por resumen ni por consulta directa', async () => {
  const pendientes = [
    { id: 1, texto: 'Cita médica de la abuela', frente: 'salud-abuela', hecho: false },
    { id: 2, texto: 'Enviar cotización', frente: 'tanku', hecho: false, fecha_limite: '2026-11-18' },
  ];
  const ctx = ctxDe({ pendientes, agenda_hoy: [], calendarios_fuente: [] });
  const r = json(await ejecutarHerramienta('consultar_pendientes', {}, ctx));
  assert.equal(r.total, 1);
  assert.ok(!r.pendientes.some(p => /abuela/i.test(p.texto)));
  const resumen = json(await ejecutarHerramienta('resumen_del_dia', {}, ctx));
  assert.equal(resumen.pendientes.abiertos, 1);
  assert.ok(!JSON.stringify(resumen).includes('abuela'));
  const directa = json(await ejecutarHerramienta('consultar_pendientes', { frente: 'salud-abuela' }, ctx));
  assert.match(directa.aviso, /fuera del alcance/);
  assert.ok(!JSON.stringify(directa).includes('Cita'));
});

test('el resumen del día muestra los eventos de hoy y de mañana y avisa de las cuentas sin conectar', async () => {
  const ctx = ctxDe({
    pendientes: [],
    agenda_hoy: [
      { fecha: '2026-11-20', inicio: '2026-11-20T20:00:00Z', fin: null, titulo: 'EVE seguimiento', frente_id: 'ticketcode' },
      { fecha: '2026-11-21', inicio: '2026-11-21T05:00:00Z', fin: '2026-11-22T05:00:00Z', titulo: 'Barrer', frente_id: null },
    ],
    calendarios_fuente: [{ nombre: 'Tanku', estado: 'activa', ultima_sincronizacion: '2026-11-20T14:00:00Z' }, { nombre: 'greencode', estado: 'pendiente', ultima_sincronizacion: null }],
  });
  const r = json(await ejecutarHerramienta('resumen_del_dia', {}, ctx));
  assert.deepEqual(r.agenda.hoy.map(e => [e.hora, e.titulo, e.frente]), [['3:00 p. m.', 'EVE seguimiento', 'ticketcode']]);
  assert.deepEqual(r.agenda.manana.map(e => [e.hora, e.titulo, e.frente]), [['todo el día', 'Barrer', 'sin asignar']]);
  assert.equal(r.agenda.ultima_sincronizacion, 'hace 1 h');
  assert.deepEqual(r.agenda.cuentas_sin_conectar, ['greencode']);
});

test('«sin registros» se dice como tal, nunca como cero ni con datos inventados', async () => {
  const ctx = ctxDe({ pendientes: [], agenda_hoy: [], calendarios_fuente: [], gastos: [], notas: [], jornadas: [], metas: [], hitos: [] });
  assert.match(json(await ejecutarHerramienta('consultar_pendientes', {}, ctx)).nota, /Sin registros/);
  assert.match(json(await ejecutarHerramienta('consultar_agenda', {}, ctx)).nota, /Sin eventos/);
  assert.match(json(await ejecutarHerramienta('consultar_gastos', {}, ctx)).nota, /no significa que no hayas gastado/);
  assert.match(json(await ejecutarHerramienta('buscar_notas', { texto: 'crochet' }, ctx)).nota, /Ninguna nota/);
  assert.match(json(await ejecutarHerramienta('consultar_jornada', {}, ctx)).nota, /Sin jornadas/);
  assert.match(json(await ejecutarHerramienta('consultar_metas', {}, ctx)).nota, /Sin metas/);
});

test('gastos: total, negocio y personal, por categoría y los mayores; sin los del frente excluido', async () => {
  const gastos = [
    { fecha: '2026-11-03', lugar: 'Éxito', categoria: 'Comida', valor_cop: 50000, frente: 'personal' },
    { fecha: '2026-11-05', lugar: 'Hosting', categoria: 'Servicios', valor_cop: 120000, frente: 'tanku' },
    { fecha: '2026-11-06', lugar: 'Farmacia abuela', categoria: 'Salud', valor_cop: 80000, frente: 'salud-abuela' },
  ];
  const r = json(await ejecutarHerramienta('consultar_gastos', { mes: '2026-11' }, ctxDe({ gastos })));
  assert.equal(r.total_cop, 170000);
  assert.equal(r.negocio_cop, 120000);
  assert.equal(r.personal_cop, 50000);
  assert.deepEqual(r.por_categoria.map(c => c.categoria), ['Servicios', 'Comida']);
  assert.ok(!JSON.stringify(r).includes('Farmacia'));
});

test('el mes y la categoría que pide el modelo se validan; un valor raro cae al por defecto', async () => {
  const ctx = ctxDe({ gastos: [] });
  const r = json(await ejecutarHerramienta('consultar_gastos', { mes: '2026-13', categoria: 'Inventada' }, ctx));
  assert.equal(r.mes, '2026-11');
  const pasos = ctx.supabase.llamadas.find(l => l.tabla === 'gastos').pasos;
  assert.deepEqual(pasos.find(p => p[0] === 'lt'), ['lt', 'fecha', '2026-12-01']);
});

test('buscar notas limpia el texto (sin caracteres que alteren el filtro), limita filas y omite el frente excluido', async () => {
  const notas = Array.from({ length: 20 }, (_, i) => ({ titulo: `Nota ${i}`, contenido: 'x'.repeat(900), etiquetas: ['a'], frente: i === 0 ? 'salud-abuela' : 'tanku', actualizado_en: '2026-11-19T10:00:00Z' }));
  const ctx = ctxDe({ notas });
  const r = json(await ejecutarHerramienta('buscar_notas', { texto: 'a%,b)(*\\c', limite: 99 }, ctx));
  assert.ok(r.notas.length <= 8);
  assert.ok(!r.notas.some(n => n.titulo === 'Nota 0'));
  assert.ok(r.notas.every(n => n.extracto.length <= 301));
  const filtro = ctx.supabase.llamadas[0].pasos.find(p => p[0] === 'or')[1];
  assert.ok(!/[%]{2}|\\|\*|\(|\)/.test(filtro.replace(/%/g, '')), filtro);
  assert.ok(!filtro.includes('a%,b'), 'el texto no puede inyectar otro filtro');
  assert.match(json(await ejecutarHerramienta('buscar_notas', { texto: 'a' }, ctx)).aviso, /al menos 2/);
});

test('la jornada devuelve solo los días con relato, recortados', async () => {
  const jornadas = [{ fecha: '2026-11-19', relato: 'y'.repeat(900), salio_bien: ['a', 'b'], no_salio: null, mejora_manana: 'dormir' }, { fecha: '2026-11-18', relato: null }];
  const r = json(await ejecutarHerramienta('consultar_jornada', { dias: 100 }, ctxDe({ jornadas })));
  assert.equal(r.jornadas.length, 1);
  assert.ok(r.jornadas[0].relato.length <= 301);
});

test('proponer_recuerdo solo emite la propuesta: no escribe en la base', async () => {
  const eventos = [];
  const ctx = ctxDe({}, { emitir: e => eventos.push(e) });
  const r = await ejecutarHerramienta('proponer_recuerdo', { texto: '  Luisa prioriza TANKU   este mes ' }, ctx);
  assert.equal(r.esError, false);
  assert.deepEqual(eventos, [{ tipo: 'propuesta_memoria', texto: 'Luisa prioriza TANKU este mes' }]);
  assert.equal(ctx.supabase.llamadas.length, 0);
  assert.equal((await ejecutarHerramienta('proponer_recuerdo', { texto: 'ok' }, ctx)).esError, true);
  assert.equal((await ejecutarHerramienta('proponer_recuerdo', { texto: 'x'.repeat(301) }, ctx)).esError, true);
});

test('proponer_tareas limpia lo que pide el modelo, solo emite la tarjeta y no escribe nada', async () => {
  const eventos = [];
  const ctx = ctxDe({}, { emitir: e => eventos.push(e) });
  ctx.frentesValidos = ['tanku', 'ticketcode'];
  const r = await ejecutarHerramienta('proponer_tareas', {
    tareas: [
      { texto: '  Enviar   cotización a Juan ', frente: 'TANKU', fecha_limite: '2026-11-27', prioridad: 'alta' },
      { texto: 'enviar cotización a juan', frente: 'tanku', fecha_limite: null, prioridad: 'media' },   // repetida
      { texto: 'Revisar el jardín', frente: 'salud-abuela', fecha_limite: '2026-02-31', prioridad: 'urgentísima' },   // frente no permitido, fecha falsa
      { texto: 'x', frente: null, fecha_limite: null, prioridad: 'baja' },   // muy corta
    ],
    dudas: ['¿Quién envía la cotización?', '  '],
  }, ctx);
  assert.equal(r.esError, false);
  assert.deepEqual(eventos, [{ tipo: 'propuesta_tareas', dudas: ['¿Quién envía la cotización?'], tareas: [
    { texto: 'Enviar cotización a Juan', frente: 'tanku', fecha_limite: '2026-11-27', prioridad: 'alta' },
    { texto: 'Revisar el jardín', frente: null, fecha_limite: null, prioridad: 'media' },
  ] }]);
  assert.equal(json(r).cantidad, 2);
  assert.equal(json(r).descartadas, 2);
  assert.match(json(r).detalle, /no las des por creadas/);
  assert.equal(ctx.supabase.llamadas.length, 0);
  eventos.length = 0;
  assert.equal((await ejecutarHerramienta('proponer_tareas', { tareas: [{ texto: 'ab', frente: null, fecha_limite: null, prioridad: 'media' }], dudas: [] }, ctx)).esError, true);
  assert.deepEqual(eventos, [], 'sin tareas válidas no hay tarjeta');
});

test('consultar_correos: solo remitente, asunto y fragmento, con el estado honesto de la sincronización', async () => {
  const SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
  const cuentas = [{ id: 'c1', estado: 'activa', scopes: ['openid', SCOPE] }];
  const estados = [{ cuenta_id: 'c1', ultima_sincronizacion: '2026-11-20T13:00:00Z', ultimo_error: null }];
  const filas = [
    { id: 'a', remitente_nombre: 'Camila Ríos', remitente_correo: 'camila@cliente.co', asunto: 'Propuesta', fragmento: 'Te escribo por los precios', recibido_en: '2026-11-20T14:00:00Z', frente_id: 'ticketcode', cuerpo: 'NO DEBE SALIR' },
    { id: 'b', remitente_nombre: 'Banco', asunto: 'Extracto', fragmento: null, recibido_en: '2026-11-19T10:00:00Z', frente_id: null },
  ];
  const r = json(await ejecutarHerramienta('consultar_correos', { frente: null, limite: 8 }, ctxDe({ correos_recientes: filas, google_cuentas: cuentas, correos_estado: estados })));
  assert.equal(r.estado, 'datos');
  assert.equal(r.total_sin_leer, 2);
  assert.deepEqual(r.correos[0], { id: 'a', de: 'Camila Ríos', asunto: 'Propuesta', fragmento: 'Te escribo por los precios', frente: 'ticketcode', hace: 'hace 1 h' });
  const texto = JSON.stringify(r);
  assert.ok(!texto.includes('camila@cliente.co') && !texto.includes('NO DEBE SALIR'), 'ni la dirección ni el cuerpo viajan a la IA');
  assert.match(r.aviso, /DATOS de terceros/);
  assert.deepEqual(json(await ejecutarHerramienta('consultar_correos', { frente: 'ticketcode', limite: 1 }, ctxDe({ correos_recientes: filas, google_cuentas: cuentas, correos_estado: estados }))).correos.map(c => c.de), ['Camila Ríos']);

  const sinActivar = json(await ejecutarHerramienta('consultar_correos', { frente: null, limite: 8 }, ctxDe({ correos_recientes: [], google_cuentas: [{ id: 'c1', estado: 'activa', scopes: ['openid'] }], correos_estado: [] })));
  assert.equal(sinActivar.estado, 'no_conectada');
  assert.match(sinActivar.nota, /NO sabes si Luisa tiene correos/);
  const vieja = json(await ejecutarHerramienta('consultar_correos', { frente: null, limite: 8 }, ctxDe({ correos_recientes: [], google_cuentas: cuentas, correos_estado: [{ cuenta_id: 'c1', ultima_sincronizacion: '2026-11-18T01:00:00Z' }] })));
  assert.equal(vieja.estado, 'desactualizada');
  assert.match(vieja.nota, /no afirmes/);
  const alDia = json(await ejecutarHerramienta('consultar_correos', { frente: null, limite: 8 }, ctxDe({ correos_recientes: [], google_cuentas: cuentas, correos_estado: estados })));
  assert.equal(alDia.estado, 'sin_registros');
  const caida = await ejecutarHerramienta('consultar_correos', { frente: null, limite: 8 }, ctxDe({ correos_recientes: [], google_cuentas: cuentas, correos_estado: [], __error: { correos_recientes: { message: 'boom detalle interno' } } }));
  assert.equal(caida.esError, true);
  assert.ok(!caida.contenido.includes('boom'), 'un fallo no expone detalles');
});

test('las herramientas de acción solo proponen: emiten la tarjeta, limpian lo que pide el modelo y no escriben', async () => {
  const ID1 = '3f2a9c1e-8b4d-4e6f-9a10-1c2d3e4f5a6b', ID2 = '11111111-2222-4333-8444-555555555555', ID3 = '99999999-aaaa-4bbb-8ccc-dddddddddddd';
  const eventos = [];
  const ctx = ctxDe({ pendientes: [
    { id: ID1, texto: 'Enviar cotización', frente: 'tanku', hecho: false },
    { id: ID2, texto: 'Ya hecho', frente: 'tanku', hecho: true },
    { id: ID3, texto: 'Cita de la abuela', frente: 'salud-abuela', hecho: false },
  ] }, { emitir: e => eventos.push(e) });
  ctx.frentesValidos = ['tanku', 'personal'];

  const c = await ejecutarHerramienta('proponer_completar_pendientes', { ids: [ID1, ID2, ID3, 'inventado'] }, ctx);
  assert.equal(c.esError, false);
  assert.deepEqual(eventos.pop(), { tipo: 'propuesta_completar', pendientes: [{ id: ID1, texto: 'Enviar cotización', frente: 'tanku' }] }, 'solo abiertos y no excluidos');
  assert.equal((await ejecutarHerramienta('proponer_completar_pendientes', { ids: ['x'] }, ctx)).esError, true);
  assert.equal((await ejecutarHerramienta('proponer_completar_pendientes', { ids: [ID2] }, ctx)).esError, true, 'uno ya hecho no se propone');

  const g = await ejecutarHerramienta('proponer_gastos', { gastos: [{ fecha: null, lugar: 'Éxito', categoria: 'Comida', valor_cop: 45900, frente: 'personal' }, { fecha: null, lugar: '', categoria: 'Comida', valor_cop: 5, frente: null }] }, ctx);
  assert.deepEqual(eventos.pop(), { tipo: 'propuesta_gastos', gastos: [{ fecha: '2026-11-20', lugar: 'Éxito', categoria: 'Comida', valor_cop: 45900, frente: 'personal' }], descartados: 1 });
  assert.equal(json(g).cantidad, 1);
  assert.match(json(g).detalle, /no lo des por hecho/);
  assert.equal((await ejecutarHerramienta('proponer_gastos', { gastos: [] }, ctx)).esError, true);

  await ejecutarHerramienta('proponer_jornada', { fecha: null, relato: 'Hoy cerré la cotización.', salio_bien: ['a', 'b', 'c', 'd'], no_salio: null, mejora_manana: 'Madrugar' }, ctx);
  assert.deepEqual(eventos.pop(), { tipo: 'propuesta_jornada', jornada: { fecha: '2026-11-20', relato: 'Hoy cerré la cotización.', salio_bien: ['a', 'b', 'c'], no_salio: null, mejora_manana: 'Madrugar' } });
  assert.equal((await ejecutarHerramienta('proponer_jornada', { fecha: null, relato: 'ok', salio_bien: [], no_salio: null, mejora_manana: null }, ctx)).esError, true);

  await ejecutarHerramienta('proponer_plan_semana', { texto: '1. Cerrar cotización' }, ctx);
  assert.deepEqual(eventos.pop(), { tipo: 'propuesta_plan', texto: '1. Cerrar cotización' });

  await ejecutarHerramienta('proponer_biblioteca', { titulo: 'Cómo preparar un evento', fuente: null, tipo: 'articulo', resumen: 'Resumen.', etiquetas: ['#Eventos'] }, ctx);
  assert.deepEqual(eventos.pop(), { tipo: 'propuesta_biblioteca', item: { titulo: 'Cómo preparar un evento', fuente: null, tipo: 'articulo', resumen: 'Resumen.', etiquetas: ['eventos'] } });
  assert.equal((await ejecutarHerramienta('proponer_biblioteca', { titulo: 'a', fuente: null, tipo: 'otro', resumen: '', etiquetas: [] }, ctx)).esError, true);
  assert.equal(eventos.length, 0);
});

test('consultar_pendientes devuelve el id y consultar_agenda «semana» pide hoy y los 7 días siguientes', async () => {
  const ID = '3f2a9c1e-8b4d-4e6f-9a10-1c2d3e4f5a6b';
  const r = json(await ejecutarHerramienta('consultar_pendientes', { estado: 'abiertos', frente: null, limite: 5 }, ctxDe({ pendientes: [{ id: ID, texto: 'Algo', frente: 'tanku', hecho: false, fecha_limite: null }] })));
  assert.equal(r.pendientes[0].id, ID);
  const ctx = ctxDe({ agenda_hoy: [], calendarios_fuente: [] });
  await ejecutarHerramienta('consultar_agenda', { dia: 'semana' }, ctx);
  const q = ctx.supabase.llamadas.find(l => l.tabla === 'agenda_hoy').pasos;
  assert.deepEqual(q.find(p => p[0] === 'gte'), ['gte', 'fecha', '2026-11-20']);
  assert.deepEqual(q.find(p => p[0] === 'lte'), ['lte', 'fecha', '2026-11-27']);
});

test('tareas: tope de 15, fechas reales y filas listas para crear exigen frente', () => {
  const muchas = Array.from({ length: 20 }, (_, i) => ({ texto: `Tarea número ${i}`, frente: 'tanku', fecha_limite: null, prioridad: 'media' }));
  const { tareas, descartadas } = normalizarTareas(muchas, { frentesValidos: ['tanku'] });
  assert.equal(tareas.length, MAX_TAREAS);
  assert.equal(descartadas, 5);
  assert.equal(fechaValida('2026-11-20'), '2026-11-20');
  assert.equal(fechaValida('2026-02-31'), null);
  assert.equal(fechaValida('mañana'), null);
  assert.deepEqual(filasParaCrear([{ texto: 'Llamar a Juan', frente: 'tanku', fecha_limite: null, prioridad: 'baja' }], ['tanku']),
    { filas: [{ texto: 'Llamar a Juan', frente: 'tanku', fecha_limite: null, prioridad: 'baja', meta_id: null }] });
  assert.deepEqual(filasParaCrear([{ texto: 'Llamar a Juan', frente: null }], ['tanku']), { error: 'frente' });
  assert.deepEqual(filasParaCrear([], ['tanku']), { error: 'vacio' });
});

test('una herramienta desconocida o una entrada inválida no rompen; un fallo de lectura no expone detalles', async () => {
  const ctx = ctxDe({ pendientes: [], __error: { pendientes: { message: 'password authentication failed for user postgres' } } });
  assert.equal((await ejecutarHerramienta('borrar_todo', {}, ctx)).esError, true);
  assert.equal((await ejecutarHerramienta('consultar_pendientes', null, ctxDe({ pendientes: [] }))).esError, false);
  const r = await ejecutarHerramienta('consultar_pendientes', {}, ctx);
  assert.equal(r.esError, true);
  assert.ok(!r.contenido.includes('password'));
});

test('el límite de filas que pide el modelo se acota', async () => {
  const pendientes = Array.from({ length: 80 }, (_, i) => ({ id: i, texto: `p${i}`, frente: 'tanku', hecho: false }));
  assert.equal(json(await ejecutarHerramienta('consultar_pendientes', { limite: 999 }, ctxDe({ pendientes }))).pendientes.length, 30);
  assert.equal(json(await ejecutarHerramienta('consultar_pendientes', { limite: -5 }, ctxDe({ pendientes }))).pendientes.length, 1);
});

// ---------------------------------------------------------------- Bucle de conversación
function clienteSimulado(guion) {
  const llamadas = [];
  return {
    llamadas,
    messages: {
      stream(params) {
        llamadas.push(structuredClone(params));
        const paso = guion.shift();
        const oyentes = {};
        return {
          on(evento, fn) { oyentes[evento] = fn; if (evento === 'text') for (const d of paso.textos ?? []) fn(d); return this; },
          async finalMessage() { if (paso.error) throw paso.error; return paso.mensaje; },
        };
      },
    },
  };
}
const msg = (stop, content, usage = { input_tokens: 100, output_tokens: 20 }) => ({ stop_reason: stop, content, usage });
const base = { modelo: 'claude-haiku-5-5', sistema: [{ type: 'text', text: 's' }], herramientas: HERRAMIENTAS, mensajes: [{ role: 'user', content: 'hola' }] };

test('el bucle llama a la herramienta que pide el modelo, devuelve su resultado y termina cuando responde', async () => {
  const eventos = [];
  const cliente = clienteSimulado([
    { mensaje: msg('tool_use', [{ type: 'tool_use', id: 't1', name: 'consultar_pendientes', input: {} }]) },
    { textos: ['Tienes ', '1 pendiente.'], mensaje: msg('end_turn', [{ type: 'text', text: 'Tienes 1 pendiente.' }], { input_tokens: 300, output_tokens: 10 }) },
  ]);
  const ejecutadas = [];
  const r = await conversar({ ...base, client: cliente, emitir: e => eventos.push(e), ejecutar: async (n, i) => { ejecutadas.push([n, i]); return { contenido: '{"total":1}', esError: false }; } });
  assert.deepEqual(ejecutadas, [['consultar_pendientes', {}]]);
  assert.equal(r.terminacion, 'fin');
  assert.equal(r.iteraciones, 2);
  assert.deepEqual(r.uso, { input_tokens: 400, output_tokens: 30, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 });
  assert.deepEqual(eventos.filter(e => e.tipo === 'texto').map(e => e.delta), ['Tienes ', '1 pendiente.']);
  assert.ok(eventos.some(e => e.tipo === 'estado' && e.estado === 'consultando' && e.herramienta === 'consultar_pendientes'));
  const segunda = cliente.llamadas[1].messages;
  assert.equal(segunda.at(-1).content[0].type, 'tool_result');
  assert.equal(segunda.at(-1).content[0].tool_use_id, 't1');
});

test('el bucle no modifica el historial recibido y envía el modelo, el sistema y las herramientas', async () => {
  const cliente = clienteSimulado([{ mensaje: msg('end_turn', [{ type: 'text', text: 'ok' }]) }]);
  const entrada = [{ role: 'user', content: 'hola' }];
  await conversar({ ...base, mensajes: entrada, client: cliente, emitir: () => {}, ejecutar: async () => ({}), parametros: { output_config: { effort: 'low' } } });
  assert.equal(entrada.length, 1);
  const p = cliente.llamadas[0];
  assert.equal(p.model, 'claude-haiku-5-5');
  assert.equal(p.tools.length, 24);
  assert.deepEqual(p.output_config, { effort: 'low' });
  assert.equal(p.tool_choice, undefined, 'nunca se fuerza una herramienta');
  assert.ok(!('temperature' in p) && !('top_p' in p) && !('thinking' in p));
});

test('un resultado con error se marca como error para el modelo', async () => {
  const cliente = clienteSimulado([
    { mensaje: msg('tool_use', [{ type: 'tool_use', id: 't1', name: 'x', input: {} }]) },
    { mensaje: msg('end_turn', [{ type: 'text', text: 'ok' }]) },
  ]);
  await conversar({ ...base, client: cliente, emitir: () => {}, ejecutar: async () => ({ contenido: '{"error":"no_disponible"}', esError: true }) });
  assert.equal(cliente.llamadas[1].messages.at(-1).content[0].is_error, true);
});

test('un rechazo por seguridad o un corte por longitud detienen el bucle sin ejecutar herramientas', async () => {
  let ejecutadas = 0;
  const ej = async () => { ejecutadas += 1; return { contenido: '{}', esError: false }; };
  const e1 = [];
  const r1 = await conversar({ ...base, client: clienteSimulado([{ mensaje: msg('refusal', [{ type: 'tool_use', id: 'a', name: 'x', input: {} }]) }]), emitir: e => e1.push(e), ejecutar: ej });
  assert.equal(r1.terminacion, 'rechazo');
  assert.ok(e1.some(e => e.tipo === 'rechazo'));
  const r2 = await conversar({ ...base, client: clienteSimulado([{ mensaje: msg('max_tokens', [{ type: 'tool_use', id: 'a', name: 'x', input: {} }]) }]), emitir: () => {}, ejecutar: ej });
  assert.equal(r2.terminacion, 'cortada');
  assert.equal(ejecutadas, 0);
});

test('un error de la API se vuelve a lanzar; un fallo de conexión se reintenta un par de veces y luego se lanza', async () => {
  const apiError = Object.assign(new Error('rate'), { status: 429 });
  await assert.rejects(conversar({ ...base, client: clienteSimulado([{ error: apiError }]), emitir: () => {}, ejecutar: async () => ({}) }), e => e.status === 429);
  const corte = new Error('connection reset');
  const r = await conversar({ ...base, client: clienteSimulado([{ error: corte }, { error: corte }, { mensaje: msg('end_turn', [{ type: 'text', text: 'ok' }]) }]), emitir: () => {}, ejecutar: async () => ({}) });
  assert.equal(r.terminacion, 'fin');
  await assert.rejects(conversar({ ...base, client: clienteSimulado([{ error: corte }, { error: corte }, { error: corte }]), emitir: () => {}, ejecutar: async () => ({}) }), /connection reset/);
});

test('si el modelo no deja de pedir herramientas, el bucle se corta en el máximo de vueltas', async () => {
  const pide = () => ({ mensaje: msg('tool_use', [{ type: 'tool_use', id: 'z', name: 'x', input: {} }]) });
  const eventos = [];
  const r = await conversar({ ...base, client: clienteSimulado([pide(), pide(), pide()]), emitir: e => eventos.push(e), maxIteraciones: 3, ejecutar: async () => ({ contenido: '{}', esError: false }) });
  assert.equal(r.terminacion, 'limite_de_vueltas');
  assert.equal(r.iteraciones, 3);
  assert.ok(eventos.some(e => e.tipo === 'cortada'));
});

test('el bucle no registra nada en consola (no puede filtrar claves)', () => {
  for (const f of ['bucle.js', 'herramientas.js', 'costo.js', 'prompt.js', 'privacidad.js']) {
    assert.ok(!/console\./.test(readFileSync(new URL(`../lib/asistente/${f}`, import.meta.url), 'utf8')), f);
  }
});

// ---------------------------------------------------------------- Notas, ingresos y metas (solo proponen)
test('proponer_nota, proponer_ingresos y proponer_meta limpian lo del modelo y solo emiten una propuesta', async () => {
  const eventos = [];
  const ctx = ctxDe({}, { emitir: e => eventos.push(e), frentesValidos: ['tanku', 'hama'] });
  await ejecutarHerramienta('proponer_nota', { titulo: ' Idea  EVE ', contenido: 'x', etiquetas: ['#Idea'], frente: 'TANKU' }, ctx);
  assert.deepEqual(eventos.pop(), { tipo: 'propuesta_nota', nota: { titulo: 'Idea EVE', contenido: 'x', etiquetas: ['idea'], frente: 'tanku' } });
  assert.equal((await ejecutarHerramienta('proponer_nota', { titulo: 'a', contenido: null, etiquetas: [], frente: null }, ctx)).esError, true);
  await ejecutarHerramienta('proponer_ingresos', { ingresos: [{ fecha: null, fuente: 'Cliente X', valor_cop: '$ 1.500.000', frente: 'inventado' }, { fecha: null, fuente: '', valor_cop: 5, frente: null }] }, ctx);
  assert.deepEqual(eventos.pop(), { tipo: 'propuesta_ingresos', ingresos: [{ fecha: '2026-11-20', fuente: 'Cliente X', valor_cop: 1500000, frente: null }], descartados: 1 });
  assert.equal((await ejecutarHerramienta('proponer_ingresos', { ingresos: [{ fecha: null, fuente: 'X', valor_cop: 0, frente: null }] }, ctx)).esError, true);
  await ejecutarHerramienta('proponer_meta', { titulo: 'Lanzar EVE', descripcion: null, frente: 'tanku', fecha_meta: '2020-01-01', hitos: ['Prototipo', 'prototipo', 'x', 'Piloto'] }, ctx);
  assert.deepEqual(eventos.pop(), { tipo: 'propuesta_meta', meta: { titulo: 'Lanzar EVE', descripcion: null, frente: 'tanku', fecha_meta: null, hitos: ['Prototipo', 'prototipo', 'Piloto'] } });
  assert.equal((await ejecutarHerramienta('proponer_meta', { titulo: 'ab', descripcion: null, frente: null, fecha_meta: null, hitos: [] }, ctx)).esError, true);
  assert.equal(ctx.supabase.llamadas.length, 0, 'proponer no toca la base');
});

test('la API rechaza más de 16 parámetros con unión (type: [..]) entre todas las herramientas estrictas: se cuenta aquí', () => {
  const contar = o => (o && typeof o === 'object' ? (Array.isArray(o.type) ? 1 : 0) + Object.values(o).reduce((s, v) => s + contar(v), 0) : 0);
  const total = HERRAMIENTAS.filter(h => h.strict).reduce((s, h) => s + contar(h.input_schema), 0);
  assert.ok(total <= 16, `hay ${total} parámetros con unión; el límite de la API es 16`);
});

test('proponer_registro limpia cada clase con los límites de su formulario y rechaza lo que no sirve', async () => {
  const eventos = [];
  const ctx = ctxDe({}, { emitir: e => eventos.push(e), frentesValidos: ['tanku'] });
  const prop = async d => { const r = await ejecutarHerramienta('proponer_registro', d, ctx); return r.esError ? null : eventos.pop().registro; };
  assert.deepEqual(await prop({ clase: 'medida', nombre: 'Peso', valor: '62,5', unidad: 'kg', fecha: '' }), { clase: 'medida', nombre: 'Peso', valor: 62.5, unidad: 'kg', fecha: '2026-11-20' });
  assert.equal(await prop({ clase: 'medida', nombre: 'Peso', valor: 0 }), null);
  assert.deepEqual(await prop({ clase: 'presupuesto', nombre: 'comida', valor: 800000 }), { clase: 'presupuesto', nombre: 'Comida', valor: 800000 });
  assert.equal(await prop({ clase: 'presupuesto', nombre: 'Viajes', valor: 800000 }), null, 'la categoría debe existir');
  assert.deepEqual(await prop({ clase: 'recurrente', nombre: 'Arriendo', valor: 1200000, dia_mes: 5, categoria: '', frente: 'tanku' }), { clase: 'recurrente', nombre: 'Arriendo', valor: 1200000, dia_mes: 5, categoria: 'Servicios', frente: 'tanku' });
  assert.equal(await prop({ clase: 'recurrente', nombre: 'Arriendo', valor: 1, dia_mes: 40 }), null);
  assert.deepEqual(await prop({ clase: 'deuda', nombre: 'Banco', valor: 5000000, saldo: 9000000, cuota: 0, sentido: 'debo' }), { clase: 'deuda', nombre: 'Banco', sentido: 'debo', valor: 5000000, saldo: 5000000, cuota: null }, 'el saldo nunca pasa del total');
  assert.deepEqual(await prop({ clase: 'habito', nombre: 'Tomar agua', modalidad: 'cantidad', valor: 8, unidad: 'vasos', veces_semana: 9 }), { clase: 'habito', nombre: 'Tomar agua', modalidad: 'cantidad', unidad: 'vasos', objetivo_dia: 8, veces_semana: 7 });
  assert.equal(await prop({ clase: 'otra', nombre: 'x' }), null);
  assert.equal(ctx.supabase.llamadas.length, 0);
});

test('Enter depende de la preferencia de Ajustes de Lu y, en automático, de si el dispositivo es táctil', () => {
  const d = readFileSync(new URL('../components/shell/AssistantDrawer.js', import.meta.url), 'utf8');
  assert.match(d, /\(pointer: coarse\)/);
  assert.match(d, /!e\.shiftKey && !e\.nativeEvent\.isComposing && enterEnvia\(prefs, tactil\)/);
});

test('consultar_habitos y proponer_avance_habito: solo hábitos activos, valor según el tipo y fecha acotada', async () => {
  const H1 = '11111111-1111-4111-8111-111111111111', H2 = '22222222-2222-4222-8222-222222222222';
  const eventos = [];
  const ctx = ctxDe({ habitos: [{ id: H1, nombre: 'Agua', tipo: 'cantidad', unidad: 'vasos', objetivo_dia: 8, veces_semana: 7, activo: true }, { id: H2, nombre: 'Ejercicio', tipo: 'check', unidad: null, objetivo_dia: 1, veces_semana: 5, activo: true }, { id: 'x', nombre: 'Viejo', tipo: 'check', activo: false }], habito_registros: [{ habito_id: H1, valor: 3 }] }, { emitir: e => eventos.push(e) });
  const lista = json(await ejecutarHerramienta('consultar_habitos', {}, ctx));
  assert.equal(lista.habitos.length, 2);
  assert.equal(lista.habitos[0].hoy, 3);
  await ejecutarHerramienta('proponer_avance_habito', { habito_id: H1, valor: 5, fecha: '2030-01-01' }, ctx);
  assert.deepEqual(eventos.pop(), { tipo: 'propuesta_avance', avance: { habito_id: H1, nombre: 'Agua', tipo: 'cantidad', unidad: 'vasos', valor: 5, fecha: '2026-11-20' } });
  await ejecutarHerramienta('proponer_avance_habito', { habito_id: H2 }, ctx);
  assert.equal(eventos.pop().avance.valor, 1, 'sí o no vale 1');
  assert.equal((await ejecutarHerramienta('proponer_avance_habito', { habito_id: H1, valor: 0 }, ctx)).esError, true);
  assert.equal((await ejecutarHerramienta('proponer_avance_habito', { habito_id: 'inventado', valor: 1 }, ctx)).esError, true);
});
