import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frenteDeSlug, filtrarPorFrente, slugsDeFrente, revisarMapa, agruparFrentes, SIN_ASIGNAR } from '../lib/domain/frentesMap.js';
import { slugificar, slugDeProyecto, validarNombre, grupoDeArea, ordenSiguiente, proyectosPorArea, mensajeDeErrorProyecto, AREAS, MAX_NOMBRE } from '../lib/domain/proyectos.js';
import { resolverTono } from '../lib/ui/tonos.js';

const BASE = [
  { slug: 'ticketcode-eventos', nombre: 'TICKETCODE · Producción de eventos', grupo: 'ticketcode', orden: 1 },
  { slug: 'ticketcode-eve', nombre: 'TICKETCODE · EVE', grupo: 'ticketcode', orden: 2 },
  { slug: 'tanku', nombre: 'TANKU', grupo: 'tanku', orden: 3 },
  { slug: 'hama', nombre: 'Hama beads', grupo: 'personal', orden: 4 },
  { slug: 'salud-abuela', nombre: 'Salud de la abuela', grupo: 'personal', orden: 7 },
  { slug: 'personal', nombre: 'Personal general', grupo: 'personal', orden: 9 },
  { slug: 'salud', nombre: 'Salud', grupo: 'personal', orden: 10 },
];

test('un proyecto nuevo cae en su área por el prefijo del slug; los antiguos siguen igual', () => {
  assert.equal(frenteDeSlug('familia-mascotas').id, 'familia');
  assert.equal(frenteDeSlug('tanku-marketing').id, 'tanku');
  assert.equal(frenteDeSlug('otros-bordado').id, 'otros');
  assert.equal(frenteDeSlug('salud-abuela').id, 'familia', 'la lista fija gana al prefijo: la salud de la abuela sigue en Familia');
  assert.equal(frenteDeSlug('salud-yoga').id, 'salud');
  assert.equal(frenteDeSlug('algo-raro'), SIN_ASIGNAR);
  assert.equal(frenteDeSlug(null), SIN_ASIGNAR);
  assert.equal(frenteDeSlug('familiar'), SIN_ASIGNAR, 'solo cuenta el prefijo completo antes del guion');
});

test('los filtros, grupos y selectores incluyen los proyectos nuevos y no pierden nada', () => {
  const regs = [{ id: 1, frente: 'familia-mascotas' }, { id: 2, frente: 'jardin' }, { id: 3, frente: 'tanku' }, { id: 4, frente: 'raro' }];
  assert.deepEqual(filtrarPorFrente(regs, 'familia').map(r => r.id), [1, 2]);
  assert.deepEqual(filtrarPorFrente(regs, 'sin-asignar').map(r => r.id), [4]);
  const todos = [...BASE.map(f => f.slug), 'familia-mascotas'];
  assert.ok(slugsDeFrente('familia', todos).includes('familia-mascotas'));
  assert.deepEqual(slugsDeFrente('sin-asignar', [...todos, 'raro']), ['raro']);
  assert.deepEqual(revisarMapa([...todos, 'raro']).sinAsignar, ['raro']);
  const g = agruparFrentes([...BASE, { slug: 'familia-mascotas', nombre: 'Mascotas' }]);
  assert.equal(g.reduce((s, x) => s + x.frentes.length, 0), BASE.length + 1);
  assert.equal(resolverTono({ frente: 'familia-mascotas' }), 'familia');
});

test('slugificar y slugDeProyecto: sin tildes, sin símbolos, único y con el área como prefijo', () => {
  assert.equal(slugificar('  Mascotas del Jardín  '), 'mascotas-del-jardin');
  assert.equal(slugificar('¡Café & Té!'), 'cafe-te');
  assert.equal(slugificar('***'), '');
  assert.equal(slugDeProyecto('familia', 'Mascotas', BASE.map(f => f.slug)), 'familia-mascotas');
  assert.equal(slugDeProyecto('familia', 'Mascotas', ['familia-mascotas']), 'familia-mascotas-2');
  assert.equal(slugDeProyecto('familia', 'Mascotas', ['familia-mascotas', 'familia-mascotas-2']), 'familia-mascotas-3');
  assert.equal(slugDeProyecto('inventada', 'Mascotas', []), null, 'un área que no existe no se acepta');
  assert.equal(slugDeProyecto('familia', '***', []), null);
  const largo = slugDeProyecto('otros', 'x'.repeat(200), []);
  assert.ok(largo.length <= 'otros-'.length + 40 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(largo), 'cumple el formato que exige la base');
  for (const a of AREAS) assert.ok(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slugDeProyecto(a.id, 'Prueba', [])), a.id);
});

test('validarNombre: largo, repetidos (sin distinguir mayúsculas) y poder conservar el propio nombre', () => {
  assert.deepEqual(validarNombre('  Mis   Mascotas ', BASE), { ok: true, nombre: 'Mis Mascotas' });
  assert.equal(validarNombre('A', BASE).error, 'corto');
  assert.equal(validarNombre('x'.repeat(MAX_NOMBRE + 1), BASE).error, 'largo');
  assert.equal(validarNombre('hama  BEADS', BASE).error, 'repetido');
  assert.equal(validarNombre('Hama beads', BASE, 'hama').ok, true, 'al renombrar puede conservar su propio nombre');
  assert.equal(validarNombre('TANKU', BASE, 'hama').error, 'repetido');
  assert.equal(validarNombre(null, BASE).error, 'corto');
});

test('grupo de la base, orden siguiente y mensajes de error sin detalles internos', () => {
  assert.deepEqual(['ticketcode', 'tanku', 'personal', 'salud', 'familia', 'otros'].map(grupoDeArea), ['ticketcode', 'tanku', 'personal', 'personal', 'personal', 'personal']);
  assert.equal(ordenSiguiente(BASE), 11);
  assert.equal(ordenSiguiente([]), 1);
  assert.match(mensajeDeErrorProyecto({ code: '23505', message: 'duplicate key value violates unique constraint "frentes_nombre_uidx"' }), /Ya existe un proyecto/);
  assert.match(mensajeDeErrorProyecto({ code: '42501' }), /propietaria/);
  const generico = mensajeDeErrorProyecto({ code: 'XX000', message: 'detalle interno secreto' });
  assert.ok(!generico.includes('secreto'));
});

test('proyectosPorArea agrupa por área, ordena y marca los archivados', () => {
  const grupos = proyectosPorArea([...BASE, { slug: 'familia-mascotas', nombre: 'Mascotas', orden: 11, archivado: true }, { slug: 'raro', nombre: 'Raro', orden: 12 }]);
  assert.deepEqual(grupos.map(g => g.area.id), ['tanku', 'ticketcode', 'personal', 'salud', 'familia', 'otros', 'sin-asignar']);
  const familia = grupos.find(g => g.area.id === 'familia').proyectos;
  assert.deepEqual(familia.map(p => [p.slug, p.archivado]), [['salud-abuela', false], ['familia-mascotas', true]]);
  assert.equal(grupos.reduce((s, g) => s + g.proyectos.length, 0), BASE.length + 2, 'no se pierde ninguno');
});

test('la pantalla solo hace lo permitido: renombrar, archivar y crear; nunca borrar ni cambiar slug o grupo', () => {
  const src = readFileSync(new URL('../components/proyectos/ProyectosPanel.js', import.meta.url), 'utf8');
  assert.ok(!/\.delete\(|\.upsert\(|\.rpc\(/.test(src));
  assert.deepEqual([...src.matchAll(/\.from\('([^']+)'\)/g)].map(m => m[1]).sort(), ['frentes', 'frentes', 'frentes']);
  assert.match(src, /update\(\{ nombre: v\.nombre \}\)/);
  assert.match(src, /update\(\{ archivado \}\)/);
  assert.match(src, /esPropietario/);
  assert.ok(!/update\(\{[^}]*(slug|grupo|orden)/.test(src), 'el slug, el grupo y el orden no se cambian');
  const pagina = readFileSync(new URL('../app/(app)/proyectos/page.js', import.meta.url), 'utf8');
  assert.match(pagina, /from\('propietario'\)/);
});

test('la migración de proyectos: sin borrar, sin escribir slug ni grupo, solo el propietario, y sin datos personales', () => {
  const sql = readFileSync(new URL('../../docs/sql/proyectos-v1/proyectos_aplicar.sql', import.meta.url), 'utf8');
  assert.match(sql, /grant update \(nombre, archivado\) on public\.frentes to authenticated/);
  assert.match(sql, /grant insert \(slug, nombre, grupo, orden\) on public\.frentes to authenticated/);
  assert.ok(!/grant[^;]*\b(delete|truncate)\b/i.test(sql), 'nadie puede borrar proyectos');
  assert.match(sql, /revoke all on public\.frentes from anon, authenticated/);
  assert.match(sql, /propietario_actualiza/);
  assert.match(sql, /propietario_crea/);
  assert.ok(!/@[a-z0-9-]+\.(com|co|net)\b/i.test(sql), 'el repositorio es público: sin correos');
});
