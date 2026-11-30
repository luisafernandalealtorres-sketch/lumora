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

// ---------------------------------------------------------------- Notas (Cerebro), ingresos y metas
export const MAX_INGRESOS = 10;
export const MAX_HITOS = 10;

/** Nota limpia o null (título obligatorio). Contenido opcional; etiquetas sin «#». */
export function normalizarNota(n, { frentesValidos = [] } = {}) {
  const titulo = una(n?.titulo, 120);
  if (titulo.length < 2) return null;
  const frente = String(n?.frente ?? '').trim().toLowerCase();
  return { titulo, contenido: limpiar(n?.contenido, 4000) || null, etiquetas: etiquetasDe(n?.etiquetas), frente: frentesValidos.includes(frente) ? frente : null };
}

/** Un ingreso limpio o null. Igual que los gastos: valor entero en COP > 0; fecha inválida = hoy; frente fuera de la lista = null. */
export function normalizarIngreso(i, { frentesValidos = [], hoy } = {}) {
  const fuente = una(i?.fuente, 80);
  const valor = valorCop(i?.valor_cop);
  if (fuente.length < 2 || !Number.isFinite(valor) || valor <= 0 || valor > 1_000_000_000_000) return null;
  const frente = String(i?.frente ?? '').trim().toLowerCase();
  return { fecha: fechaValida(i?.fecha) ?? hoy ?? null, fuente, valor_cop: valor, frente: frentesValidos.includes(frente) ? frente : null };
}

export function normalizarIngresos(lista, opciones) {
  const ingresos = [];
  let descartados = 0;
  for (const i of Array.isArray(lista) ? lista : []) {
    const n = normalizarIngreso(i, opciones);
    if (!n || ingresos.length >= MAX_INGRESOS) { descartados++; continue; }
    ingresos.push(n);
  }
  return { ingresos, descartados };
}

/** Filas para insertar en `ingresos` a partir de lo que quedó en la tarjeta. Exige frente en cada una. */
export function filasIngresos(ingresos, frentesValidos) {
  const filas = [];
  for (const i of ingresos ?? []) {
    const n = normalizarIngreso(i, { frentesValidos });
    if (!n) return { error: 'valor' };
    if (!n.frente || !n.fecha) return { error: 'frente' };
    filas.push({ fecha: n.fecha, fuente: n.fuente, valor_cop: n.valor_cop, frente: n.frente });
  }
  return filas.length ? { filas } : { error: 'vacio' };
}

/** Meta limpia (con hitos) o null. Título obligatorio; fecha opcional, no pasada. Hasta 10 hitos de 2 a 120 caracteres. */
export function normalizarMeta(m, { frentesValidos = [], hoy } = {}) {
  const titulo = una(m?.titulo, 120);
  if (titulo.length < 3) return null;
  const frente = String(m?.frente ?? '').trim().toLowerCase();
  const fecha = fechaValida(m?.fecha_meta);
  return {
    titulo,
    descripcion: limpiar(m?.descripcion, 600) || null,
    frente: frentesValidos.includes(frente) ? frente : null,
    fecha_meta: fecha && (!hoy || fecha >= hoy) ? fecha : null,
    hitos: [...new Set((Array.isArray(m?.hitos) ? m.hitos : []).map(h => una(h, 120)).filter(h => h.length >= 2))].slice(0, MAX_HITOS),
  };
}

// ---------------------------------------------------------------- Hábitos, medidas de salud, pagos fijos, deudas y presupuestos
export const CLASES_REGISTRO = ['habito', 'medida', 'recurrente', 'deuda', 'presupuesto'];

/** Número con decimales («62,5», «62.5»); NaN si no es un número. */
export function decimal(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : Number.NaN;
  const t = String(v ?? '').replace(/[\s$]/g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN;
}

/**
 * Un registro de otra pantalla (hábito, medida, pago fijo, deuda o presupuesto) limpio, o null si no sirve.
 * Cada clase usa los mismos campos y límites que su formulario en la app.
 */
export function normalizarRegistro(r, { frentesValidos = [], hoy } = {}) {
  const clase = r?.clase;
  if (!CLASES_REGISTRO.includes(clase)) return null;
  const nombre = una(r?.nombre, 80);
  if (nombre.length < 2) return null;
  const frente = String(r?.frente ?? '').trim().toLowerCase();
  const frenteOk = frentesValidos.includes(frente) ? frente : null;
  if (clase === 'habito') {
    const modalidad = r?.modalidad === 'cantidad' ? 'cantidad' : 'check';
    const objetivo = modalidad === 'cantidad' ? decimal(r?.valor) : 1;
    const veces = Math.round(Number(r?.veces_semana));
    return { clase, nombre, modalidad, unidad: modalidad === 'cantidad' ? una(r?.unidad, 20) || null : null,
      objetivo_dia: Number.isFinite(objetivo) && objetivo > 0 ? objetivo : 1, veces_semana: Number.isFinite(veces) ? Math.min(7, Math.max(1, veces)) : 7 };
  }
  if (clase === 'medida') {
    const valor = decimal(r?.valor);
    if (!Number.isFinite(valor) || valor <= 0 || valor > 100000) return null;
    return { clase, nombre, valor, unidad: una(r?.unidad, 20) || null, fecha: fechaValida(r?.fecha) ?? hoy ?? null };
  }
  const valor = valorCop(r?.valor);
  if (clase === 'presupuesto') {
    const categoria = CATEGORIAS.find(c => c.toLowerCase() === nombre.toLowerCase());
    if (!categoria || !Number.isFinite(valor) || valor <= 0 || valor > 1_000_000_000_000) return null;
    return { clase, nombre: categoria, valor };
  }
  if (clase === 'recurrente') {
    const dia = Math.round(Number(r?.dia_mes));
    if (!Number.isFinite(valor) || valor < 0 || valor > 1_000_000_000_000 || !Number.isFinite(dia) || dia < 1 || dia > 31) return null;
    return { clase, nombre, valor, dia_mes: dia, categoria: CATEGORIAS.includes(r?.categoria) ? r.categoria : 'Servicios', frente: frenteOk };
  }
  // deuda
  if (!Number.isFinite(valor) || valor <= 0 || valor > 1_000_000_000_000) return null;
  const saldo = valorCop(r?.saldo);
  const cuota = valorCop(r?.cuota);
  return { clase, nombre, sentido: r?.sentido === 'me_deben' ? 'me_deben' : 'debo', valor,
    saldo: Number.isFinite(saldo) && saldo >= 0 ? Math.min(saldo, valor) : valor, cuota: Number.isFinite(cuota) && cuota > 0 ? cuota : null };
}

/** Avance de un hábito de hoy (o de un día reciente): valor > 0 (un hábito de sí o no vale 1). Fecha no futura ni de hace más de 14 días. */
export function normalizarAvance(a, { habito, hoy, desde } = {}) {
  if (!habito || !hoy) return null;
  const v = habito.tipo === 'cantidad' ? decimal(a?.valor) : 1;
  if (!Number.isFinite(v) || v <= 0 || v > 100000) return null;
  let fecha = fechaValida(a?.fecha) ?? hoy;
  if (fecha > hoy || (desde && fecha < desde)) fecha = hoy;
  return { habito_id: habito.id, nombre: habito.nombre, tipo: habito.tipo === 'cantidad' ? 'cantidad' : 'check', unidad: habito.unidad ?? null, valor: v, fecha };
}

/** Ids de pendientes pedidos por el modelo: solo textos con forma de uuid, sin repetidos y con tope. */
export const idsValidos = lista => [...new Set((Array.isArray(lista) ? lista : []).map(x => String(x ?? '').trim().toLowerCase())
  .filter(x => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x)))].slice(0, MAX_IDS);
