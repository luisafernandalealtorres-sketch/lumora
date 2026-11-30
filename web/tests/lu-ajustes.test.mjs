import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizarPrefsLu, enterEnvia, leerPrefsLu, guardarPrefsLu, resumenUso, PREFS_LU_INICIALES, CLAVE_PREFS_LU } from '../lib/domain/prefsLu.js';

const leer = r => readFileSync(new URL(r, import.meta.url), 'utf8');
const almacen = (inicial = {}) => { const m = new Map(Object.entries(inicial)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };

test('las preferencias raras vuelven al valor inicial y las válidas se conservan', () => {
  assert.deepEqual(normalizarPrefsLu(null), PREFS_LU_INICIALES);
  assert.deepEqual(normalizarPrefsLu({ enter: 'otra', sugerencias: 'sí' }), PREFS_LU_INICIALES);
  assert.deepEqual(normalizarPrefsLu({ enter: 'salto', sugerencias: false }), { enter: 'salto', sugerencias: false });
});

test('Enter: automático según el dispositivo, o forzado por la preferencia', () => {
  assert.equal(enterEnvia({ enter: 'auto' }, true), false);
  assert.equal(enterEnvia({ enter: 'auto' }, false), true);
  assert.equal(enterEnvia({ enter: 'enviar' }, true), true);
  assert.equal(enterEnvia({ enter: 'salto' }, false), false);
});

test('guardar y leer preferencias; un almacenamiento roto no rompe nada', () => {
  const a = almacen();
  assert.deepEqual(leerPrefsLu(a), PREFS_LU_INICIALES);
  assert.equal(guardarPrefsLu(a, { enter: 'enviar', sugerencias: false }), true);
  assert.deepEqual(leerPrefsLu(a), { enter: 'enviar', sugerencias: false });
  assert.deepEqual(leerPrefsLu(almacen({ [CLAVE_PREFS_LU]: '{no es json' })), PREFS_LU_INICIALES);
  const roto = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); } };
  assert.deepEqual(leerPrefsLu(roto), PREFS_LU_INICIALES);
  assert.equal(guardarPrefsLu(roto, PREFS_LU_INICIALES), false);
});

test('el uso del mes: sin dato no es cero; con dato, porcentaje y tope', () => {
  assert.equal(resumenUso(null, 4), null);
  assert.equal(resumenUso(undefined, 4), null);
  assert.equal(resumenUso(1, 0), null);
  const u = resumenUso(0.4, 4);
  assert.equal(u.porcentaje, 10);
  assert.match(u.texto, /^US\$ 0,40 de US\$ 4,00$/);
  assert.equal(resumenUso(9, 4).fraccion, 1);
  assert.equal(resumenUso(0, 4).porcentaje, 0, 'un cero real sí es 0 %');
});

test('la pantalla Lu: el chat ya no lleva la fila fija de memoria y la pantalla maneja los recuerdos y las preferencias', () => {
  const d = leer('../components/shell/AssistantDrawer.js');
  assert.ok(!/Lo que recuerdo|olvidar\(|cargarMemoria/.test(d), 'el chat no administra la memoria');
  assert.match(d, /router\.push\('\/lu'\)/);
  const p = leer('../components/lu/LuPanel.js');
  assert.match(p, /from\('asistente_memoria'\)\.insert/);
  assert.match(p, /from\('asistente_memoria'\)\.delete\(\)\.eq\('id'/);
  assert.ok(!/fetch\(|\.rpc\(/.test(p), 'el panel no llama al servidor: el tope y los frentes se muestran, no se cambian');
  const pg = leer('../app/(app)/lu/page.js');
  assert.match(pg, /asistente_gasto_mes/);
  assert.match(pg, /ASISTENTE_FRENTES_EXCLUIDOS/);
});
