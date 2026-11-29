import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unirDictado, textoDeResultados, mensajeErrorDictado, claseReconocimiento, IDIOMA_DICTADO } from '../lib/domain/dictado.js';
import { ICONOS } from '../components/ui/icons.js';

test('lo dictado se une al texto con un solo espacio y sin perder lo escrito', () => {
  assert.equal(unirDictado('Hola', 'qué tengo hoy'), 'Hola qué tengo hoy');
  assert.equal(unirDictado('Hola   ', '  qué   tengo hoy '), 'Hola qué tengo hoy');
  assert.equal(unirDictado('', 'qué tengo hoy'), 'qué tengo hoy');
  assert.equal(unirDictado('Hola', ''), 'Hola');
  assert.equal(unirDictado(null, null), '');
});

test('textoDeResultados une las frases reconocidas en orden', () => {
  const r = [[{ transcript: ' recuérdame ' }], [{ transcript: 'llamar a Juan  mañana' }], [], null];
  assert.equal(textoDeResultados(r), 'recuérdame llamar a Juan mañana');
  assert.equal(textoDeResultados(undefined), '');
});

test('cada error del dictado se explica en español y una cancelación normal no molesta', () => {
  for (const c of ['not-allowed', 'service-not-allowed', 'no-speech', 'audio-capture', 'network', 'language-not-supported']) assert.ok(mensajeErrorDictado(c).length > 20, c);
  assert.equal(mensajeErrorDictado('aborted'), '');
  assert.match(mensajeErrorDictado('algo-raro'), /Intenta de nuevo/);
  assert.ok(!mensajeErrorDictado('algo-raro').includes('algo-raro'), 'no muestra códigos internos');
});

test('detecta el reconocimiento de voz del navegador, con o sin prefijo, y devuelve null si no existe', () => {
  const A = class {}, B = class {};
  assert.equal(claseReconocimiento({ SpeechRecognition: A, webkitSpeechRecognition: B }), A);
  assert.equal(claseReconocimiento({ webkitSpeechRecognition: B }), B);
  assert.equal(claseReconocimiento({}), null);
  assert.equal(claseReconocimiento(undefined), null);
  assert.equal(IDIOMA_DICTADO, 'es-CO');
});

test('el micrófono existe como icono y el botón solo aparece si el navegador soporta voz', () => {
  assert.ok(ICONOS.mic?.d?.length >= 2);
  const src = readFileSync(new URL('../components/shell/AssistantDrawer.js', import.meta.url), 'utf8');
  assert.match(src, /claseReconocimiento\(window\)/);
  assert.match(src, /hayVoz &&/);
  assert.match(src, /IDIOMA_DICTADO/);
  assert.ok(!/fetch\([^)]*audio|MediaRecorder|getUserMedia/.test(src), 'la app no graba ni sube audio: solo usa el dictado del navegador');
});
