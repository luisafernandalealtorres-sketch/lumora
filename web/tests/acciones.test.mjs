import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarGasto, normalizarGastos, filasGastos, normalizarJornada, normalizarPlan, normalizarBiblioteca, etiquetasDe, idsValidos, MAX_GASTOS,
} from '../lib/asistente/acciones.js';

const HOY = '2026-11-29';

test('gastos: valor entero en COP, categoría válida, fecha real y frente de la lista', () => {
  const g = normalizarGasto({ fecha: '2026-11-28', lugar: '  Éxito  ', categoria: 'Comida', valor_cop: '$ 45.900', frente: 'TANKU' }, { frentesValidos: ['tanku'], hoy: HOY });
  assert.deepEqual(g, { fecha: '2026-11-28', lugar: 'Éxito', categoria: 'Comida', valor_cop: 45900, frente: 'tanku' });
  const raro = normalizarGasto({ fecha: '2026-02-31', lugar: 'Uber', categoria: 'Viajes', valor_cop: 12000.4, frente: 'inventado' }, { frentesValidos: ['tanku'], hoy: HOY });
  assert.deepEqual(raro, { fecha: HOY, lugar: 'Uber', categoria: 'Otros', valor_cop: 12000, frente: null });
  for (const mal of [{ lugar: 'x', valor_cop: 10 }, { lugar: 'Tienda', valor_cop: 0 }, { lugar: 'Tienda', valor_cop: -5 }, { lugar: 'Tienda', valor_cop: 'mucho' }, { lugar: 'Tienda', valor_cop: 2e9 }, null]) {
    assert.equal(normalizarGasto(mal, { hoy: HOY }), null, JSON.stringify(mal));
  }
});

test('gastos: tope de 10 y se cuentan los descartados; filas para guardar exigen frente', () => {
  const muchos = Array.from({ length: 14 }, (_, i) => ({ lugar: `Tienda ${i}`, valor_cop: 1000 + i, categoria: 'Compras' }));
  const { gastos, descartados } = normalizarGastos([...muchos, { lugar: '', valor_cop: 5 }], { hoy: HOY });
  assert.equal(gastos.length, MAX_GASTOS);
  assert.equal(descartados, 5);
  assert.deepEqual(filasGastos([{ lugar: 'Tienda', valor_cop: 1000, categoria: 'Compras', fecha: HOY, frente: null }], ['tanku']), { error: 'frente' });
  assert.deepEqual(filasGastos([{ lugar: 'Tienda', valor_cop: 0, frente: 'tanku', fecha: HOY }], ['tanku']), { error: 'valor' });
  assert.deepEqual(filasGastos([], ['tanku']), { error: 'vacio' });
  assert.deepEqual(filasGastos([{ lugar: 'Tienda', valor_cop: 1000, categoria: 'Compras', fecha: HOY, frente: 'tanku' }], ['tanku']),
    { filas: [{ fecha: HOY, lugar: 'Tienda', categoria: 'Compras', valor_cop: 1000, frente: 'tanku' }] });
});

test('jornada: el relato es obligatorio, máximo 3 cosas buenas, y la fecha no puede ser futura ni muy vieja', () => {
  const j = normalizarJornada({ relato: '  Hoy avancé con la cotización.  ', salio_bien: ['a', 'b', 'c', 'd', ''], no_salio: ' nada ', mejora_manana: '', fecha: '2026-12-30' }, { hoy: HOY, desde: '2026-11-15' });
  assert.deepEqual(j, { fecha: HOY, relato: 'Hoy avancé con la cotización.', salio_bien: ['a', 'b', 'c'], no_salio: 'nada', mejora_manana: null });
  assert.equal(normalizarJornada({ relato: 'ok' }, { hoy: HOY }), null);
  assert.equal(normalizarJornada({ relato: 'Un día largo y bueno' }, {}), null);
  assert.equal(normalizarJornada({ relato: 'Un día largo y bueno', fecha: '2026-10-01' }, { hoy: HOY, desde: '2026-11-15' }).fecha, HOY, 'una fecha muy vieja vuelve a hoy');
  assert.equal(normalizarJornada({ relato: 'Un día largo y bueno', fecha: '2026-11-27' }, { hoy: HOY, desde: '2026-11-15' }).fecha, '2026-11-27');
});

test('plan de la semana y Biblioteca: largos, tipo permitido y etiquetas limpias', () => {
  assert.equal(normalizarPlan('hola'), null);
  assert.equal(normalizarPlan('  1. Cerrar la cotización\n2. Demo  '), '1. Cerrar la cotización\n2. Demo');
  assert.equal(normalizarPlan('x'.repeat(5000)).length, 3000);
  const b = normalizarBiblioteca({ titulo: '  Cómo preparar un evento ', fuente: '', tipo: 'podcast', resumen: 'Línea 1.\nLínea 2.', etiquetas: ['#Eventos', 'planeación', 'eventos', 'x y z', ''] });
  assert.deepEqual(b, { titulo: 'Cómo preparar un evento', fuente: null, tipo: 'otro', resumen: 'Línea 1.\nLínea 2.', etiquetas: ['eventos', 'planeación', 'x-y-z'] });
  assert.equal(normalizarBiblioteca({ titulo: 'a' }), null);
  assert.deepEqual(etiquetasDe('uno, Dos, #tres, uno'), ['uno', 'dos', 'tres']);
  assert.equal(etiquetasDe(Array.from({ length: 20 }, (_, i) => `t${i}`)).length, 8);
});

test('ids de pendientes: solo uuid reales, sin repetidos y con tope', () => {
  const id = '3f2a9c1e-8b4d-4e6f-9a10-1c2d3e4f5a6b';
  assert.deepEqual(idsValidos([id, id.toUpperCase(), 'no-es-un-id', '', null, 42]), [id]);
  assert.deepEqual(idsValidos('no es lista'), []);
  assert.equal(idsValidos(Array.from({ length: 40 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)).length, 20);
});

test('valorCop entiende el punto de miles colombiano y rechaza lo que no es un valor', async () => {
  const { valorCop } = await import('../lib/asistente/acciones.js');
  assert.equal(valorCop('$ 45.900'), 45900);
  assert.equal(valorCop('1.250.000,50'), 1250001);
  assert.equal(valorCop('45900'), 45900);
  assert.equal(valorCop('12,5'), 13);
  assert.equal(valorCop(12000.4), 12000);
  assert.ok(Number.isNaN(valorCop('mucho')) && Number.isNaN(valorCop('')) && Number.isNaN(valorCop(null)));
});
