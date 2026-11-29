// Acciones que Lu PROPONE (siempre con una tarjeta que Luisa aprueba): gastos, jornada, plan de la semana y Biblioteca.
// Lógica pura y compartida: la herramienta (servidor) limpia lo que pide el modelo, y la pantalla valida lo que Luisa edita antes de guardar.
// Nada de aquí escribe en la base.
import { CATEGORIAS } from '../format.js';
import { fechaValida } from './tareas.js';

export const MAX_GASTOS = 10;
export const MAX_IDS = 20;
export const TIPOS_BIBLIOTECA = ['articulo', 'video', 'libro', 'otro'];

const limpiar = (t, max) => String(t ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const una = (t, max) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// ---------------------------------------------------------------- Gastos
/** Valor en COP entero. Entiende «$ 45.900» (punto de miles), «45900» y «1.250.000,50»; un número se redondea. NaN si no es un valor. */
export function valorCop(v) {
  if (typeof v === 'number') return Math.round(v);
  const t = String(v ?? '').replace(/[\s$]/g, '').replace(/cop$/i, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Math.round(Number(t.replace(/\./g, '').replace(',', '.')));
  if (/^\d+([.,]\d{1,2})?$/.test(t)) return Math.round(Number(t.replace(',', '.')));
  return Number.NaN;
}

/** Un gasto limpio o null. Valor entero en COP (> 0); categoría fuera de la lista = «Otros»; fecha inválida = hoy; frente fuera de la lista = null. */
export function normalizarGasto(g, { frentesValidos = [], hoy } = {}) {
  const lugar = una(g?.lugar, 80);
  const valor = valorCop(g?.valor_cop);
  if (lugar.length < 2 || !Number.isFinite(valor) || valor <= 0 || valor > 1_000_000_000) return null;
  const frente = String(g?.frente ?? '').trim().toLowerCase();
  return {
    fecha: fechaValida(g?.fecha) ?? hoy ?? null,
    lugar,
    categoria: CATEGORIAS.includes(g?.categoria) ? g.categoria : 'Otros',
    valor_cop: valor,
    frente: frentesValidos.includes(frente) ? frente : null,
  };
}

export function normalizarGastos(lista, opciones) {
  const gastos = [];
  let descartados = 0;
  for (const g of Array.isArray(lista) ? lista : []) {
    const n = normalizarGasto(g, opciones);
    if (!n || gastos.length >= MAX_GASTOS) { descartados++; continue; }
    gastos.push(n);
  }
  return { gastos, descartados };
}

/** Filas para insertar en `gastos` a partir de lo que quedó en la tarjeta. Exige frente en cada una. */
export function filasGastos(gastos, frentesValidos) {
  const filas = [];
  for (const g of gastos ?? []) {
    const n = normalizarGasto(g, { frentesValidos });
    if (!n) return { error: 'valor' };
    if (!n.frente || !n.fecha) return { error: 'frente' };
    filas.push({ fecha: n.fecha, lugar: n.lugar, categoria: n.categoria, valor_cop: n.valor_cop, frente: n.frente });
  }
  return filas.length ? { filas } : { error: 'vacio' };
}

// ---------------------------------------------------------------- Jornada y plan de la semana
/** Jornada limpia o null (el relato es obligatorio). La fecha no puede ser futura ni de hace más de 14 días. */
export function normalizarJornada(j, { hoy, desde } = {}) {
  const relato = limpiar(j?.relato, 1500);
  if (relato.length < 5 || !hoy) return null;
  let fecha = fechaValida(j?.fecha) ?? hoy;
  if (fecha > hoy || (desde && fecha < desde)) fecha = hoy;
  return {
    fecha,
    relato,
    salio_bien: (Array.isArray(j?.salio_bien) ? j.salio_bien : []).map(x => una(x, 200)).filter(Boolean).slice(0, 3),
    no_salio: una(j?.no_salio, 600) || null,
    mejora_manana: una(j?.mejora_manana, 300) || null,
  };
}

/** Plan de la semana (texto de 5 a 3000 caracteres) o null. */
export function normalizarPlan(texto) {
  const t = limpiar(texto, 3000);
  return t.length >= 5 ? t : null;
}

// ---------------------------------------------------------------- Biblioteca
export const etiquetasDe = valor => [...new Set((Array.isArray(valor) ? valor : String(valor ?? '').split(','))
  .map(t => String(t ?? '').trim().toLowerCase().replace(/^#/, '').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 30)).filter(Boolean))].slice(0, 8);

/** Elemento de Biblioteca limpio o null. */
export function normalizarBiblioteca(b) {
  const titulo = una(b?.titulo, 200);
  if (titulo.length < 2) return null;
  return {
    titulo,
    fuente: una(b?.fuente, 300) || null,
    tipo: TIPOS_BIBLIOTECA.includes(b?.tipo) ? b.tipo : 'otro',
    resumen: limpiar(b?.resumen, 1200) || null,
    etiquetas: etiquetasDe(b?.etiquetas),
  };
}

/** Ids de pendientes pedidos por el modelo: solo textos con forma de uuid, sin repetidos y con tope. */
export const idsValidos = lista => [...new Set((Array.isArray(lista) ? lista : []).map(x => String(x ?? '').trim().toLowerCase())
  .filter(x => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x)))].slice(0, MAX_IDS);
