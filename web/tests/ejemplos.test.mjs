import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EJEMPLOS, lineasDe } from '../lib/domain/ejemplos.js';
import { CATEGORIAS } from '../lib/format.js';

const leer = r => readFileSync(new URL(r, import.meta.url), 'utf8');

test('los ejemplos cumplen lo que exigen los formularios (largos, categorías, tipos, número)', () => {
  assert.ok(EJEMPLOS.pendiente.texto.length > 3 && EJEMPLOS.pendiente.texto.length <= 200);
  assert.ok(EJEMPLOS.nota.titulo && EJEMPLOS.nota.contenido && EJEMPLOS.nota.etiquetas);
  assert.ok(['articulo', 'video', 'libro', 'otro'].includes(EJEMPLOS.biblioteca.tipo));
  assert.ok(EJEMPLOS.habito.nombre.length <= 80 && Number(EJEMPLOS.habito.minutos) > 0);
  assert.ok(['manual', 'temporizador'].includes(EJEMPLOS.habito.modo) && ['diaria', 'dias'].includes(EJEMPLOS.habito.frecuencia));
  assert.ok(CATEGORIAS.includes(EJEMPLOS.gasto.categoria) && CATEGORIAS.includes(EJEMPLOS.recurrente.categoria));
  assert.ok(Number(EJEMPLOS.gasto.valor) > 0 && Number(EJEMPLOS.recurrente.valor) > 0);
  const dia = Number(EJEMPLOS.recurrente.dia);
  assert.ok(Number.isInteger(dia) && dia >= 1 && dia <= 31);
  for (const k of ['relato', 'b1', 'b2', 'b3', 'no_salio', 'mejora_manana']) assert.ok(EJEMPLOS.jornada[k], k);
});

test('los ejemplos son genéricos: sin correos, teléfonos, enlaces ni nombres de personas', () => {
  const texto = JSON.stringify(EJEMPLOS);
  assert.ok(!/@|https?:|www\.|\d{7,}/i.test(texto.replace(/"(valor|monto|total|saldo|cuota)":"\d+"/g, '')), 'sin correos, enlaces ni teléfonos');
  assert.ok(!/(luisa|camila|paul|wilson|tanku|ticketcode|greencode|abuela)/i.test(texto), 'sin nombres propios ni de proyectos');
});

test('lineasDe separa por líneas y quita vacías', () => {
  assert.deepEqual(lineasDe('uno\n\n  dos \n'), ['uno', 'dos']);
  assert.deepEqual(lineasDe(null), []);
});

test('la tarjeta de ejemplo está marcada, no guarda nada y avisa que no son datos reales', () => {
  const c = leer('../components/ui/EjemploVacio.js');
  assert.match(c, /Ejemplo/);
  assert.match(c, /No son tus datos/);
  assert.match(c, /data-ejemplo="true"/);
  assert.ok(!/supabase|fetch\(|\.insert\(/.test(c), 'solo presenta; no escribe');
});

test('cada pantalla muestra el ejemplo solo cuando está vacía y lo copia al formulario (sin guardar)', () => {
  const casos = {
    '../components/cerebro/CerebroPanel.js': /!abierto && <EjemploVacio/,
    '../components/biblioteca/BibliotecaPanel.js': /!abierto && <EjemploVacio/,
    '../components/metas/MetasPanel.js': /!metas\.length && !abierto && <EjemploVacio/,
    '../components/habitos/HabitosPanel.js': /!creando && <EjemploVacio/,
    '../components/jornada/JornadaPanel.js': /conRelato\.length === 0 && !sucio/,
    '../components/finanzas/FinanzasPanel.js': /<EjemploVacio titulo=\{`\$\{EJEMPLOS\.gasto/,
    '../components/home/HoyPrioridades.js': /!texto && <EjemploVacio/,
  };
  for (const [archivo, patron] of Object.entries(casos)) assert.match(leer(archivo), patron, archivo);
  // «Usar este ejemplo» solo llena el formulario: en ningún sitio llama directamente a insert con el ejemplo.
  for (const archivo of Object.keys(casos)) assert.ok(!/insert\(\{[^}]*EJEMPLOS/.test(leer(archivo)), archivo);
});
