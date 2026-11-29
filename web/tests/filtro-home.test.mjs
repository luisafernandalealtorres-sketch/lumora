import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filtrarHome, avisoOcultos, NO_FILTRABLE } from '../lib/domain/filtroHome.js';
import { aplicaFiltro, MODULOS_CON_FILTRO } from '../lib/domain/frenteActivo.js';

const datos = {
  pendientes: [
    { id: 1, frente: 'tanku', hecho: false }, { id: 2, frente: 'ticketcode-eve', hecho: false }, { id: 3, frente: 'hama', hecho: true },
    { id: 4, frente: 'familia-mascotas', hecho: false },
  ],
  metas: [{ id: 'm1', frente: 'tanku' }, { id: 'm2', frente: 'jardin' }],
  hitos: [{ meta_id: 'm1', hecho: true }, { meta_id: 'm2', hecho: false }],
  gastos: [{ valor_cop: 10, frente: 'tanku' }, { valor_cop: 20, frente: 'salud' }],
  presupuestos: [{ categoria: 'Comida', monto_cop: 100 }],
  recurrentes: [{ id: 'r1', frente: 'tanku' }, { id: 'r2', frente: 'hogar' }],
  notas: [{ id: 'n1', frente: 'ticketcode-eve' }],
  agenda: [{ id: 'a1', frente_id: 'tanku' }, { id: 'a2', frente_id: 'ticketcode' }, { id: 'a3', frente_id: null }, { id: 'a4', frente_id: 'tanku' }],
  correos: [{ id: 'c1', frente_id: 'ticketcode' }, { id: 'c2', frente_id: null }, { id: 'c3', frente_id: null }],
  jornadas: [{ fecha: '2026-11-29' }], habitos: [{ id: 'h1' }],
};

test('sin frente activo no se toca nada', () => {
  const r = filtrarHome(datos, null);
  assert.equal(r.activo, false);
  assert.equal(r.datos, datos, 'la misma referencia: nada se copia ni se pierde');
  assert.deepEqual(Object.values(r.ocultos), [0, 0, 0, 0, 0]);
});

test('con un frente activo filtra pendientes, metas, hitos, gastos, recurrentes, notas, agenda y correos', () => {
  const r = filtrarHome(datos, 'tanku');
  assert.equal(r.activo, true);
  assert.deepEqual(r.datos.pendientes.map(p => p.id), [1]);
  assert.deepEqual(r.datos.metas.map(m => m.id), ['m1']);
  assert.deepEqual(r.datos.hitos.map(h => h.meta_id), ['m1'], 'solo los hitos de las metas que se muestran');
  assert.deepEqual(r.datos.gastos, [{ valor_cop: 10, frente: 'tanku' }]);
  assert.deepEqual(r.datos.recurrentes.map(x => x.id), ['r1']);
  assert.deepEqual(r.datos.notas, []);
  assert.deepEqual(r.datos.agenda.map(a => a.id), ['a1', 'a4']);
  assert.deepEqual(r.datos.correos, []);
});

test('un proyecto creado desde la app cae en su área y se filtra con ella', () => {
  assert.deepEqual(filtrarHome(datos, 'familia').datos.pendientes.map(p => p.id), [4]);
  assert.deepEqual(filtrarHome(datos, 'ticketcode').datos.pendientes.map(p => p.id), [2]);
  assert.deepEqual(filtrarHome(datos, 'otros').datos.pendientes.map(p => p.id), [3]);
});

test('lo que no tiene frente no se filtra, y los presupuestos globales se quitan para no comparar mal', () => {
  const r = filtrarHome(datos, 'tanku');
  assert.equal(r.datos.jornadas, datos.jornadas);
  assert.equal(r.datos.habitos, datos.habitos);
  assert.deepEqual(r.datos.presupuestos, []);
  assert.deepEqual(datos.presupuestos.length, 1, 'los datos originales no se modifican');
  assert.ok(NO_FILTRABLE.includes('hábitos') && NO_FILTRABLE.includes('jornada'));
});

test('se cuenta lo que se oculta y lo que está sin asignar, para avisarlo', () => {
  const r = filtrarHome(datos, 'tanku');
  assert.deepEqual(r.ocultos, { agenda: 2, correos: 3, sinAsignarAgenda: 1, sinAsignarCorreos: 2, pendientes: 3 });
  assert.equal(avisoOcultos(2, 'evento', 'eventos'), '2 eventos de otros frentes o sin asignar no se muestran.');
  assert.equal(avisoOcultos(1, 'correo', 'correos'), '1 correo de otros frentes o sin asignar no se muestra.');
  assert.equal(avisoOcultos(0, 'correo', 'correos'), '');
});

test('datos ausentes (una lectura que falló) no rompen el filtro', () => {
  const r = filtrarHome({ pendientes: null, metas: null, hitos: null, gastos: null, presupuestos: null, recurrentes: null, notas: null, agenda: null, correos: null }, 'tanku');
  assert.equal(r.datos.pendientes, null);
  assert.equal(r.datos.agenda, null, 'un error de lectura sigue siendo null, no se vuelve vacío');
  assert.deepEqual(Object.values(r.ocultos), [0, 0, 0, 0, 0]);
});

test('Home ya aplica el filtro y lo dice sin simular lo que no filtra', () => {
  assert.ok(MODULOS_CON_FILTRO.includes('mi-dia') && aplicaFiltro('mi-dia'));
  const app = readFileSync(new URL('../components/home/HomeApp.js', import.meta.url), 'utf8');
  assert.match(app, /filtrarHome\(/);
  assert.match(app, /useFrenteActivo\(/);
  const ctl = readFileSync(new URL('../components/shell/FrenteControl.js', import.meta.url), 'utf8');
  assert.match(ctl, /notaDeFiltro/);
});
