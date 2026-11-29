// Crear eventos de calendario desde Lumora: reglas puras. Se usa en la pantalla, en la herramienta de Lu y (copia idéntica) en la función
// `crear-evento` del servidor: una prueba exige que las dos copias sean iguales.
//
// Solo CREAR: sin invitados, sin avisos por correo, sin mover ni borrar. Hora de Bogotá (UTC-5, sin horario de verano).

export const SCOPE_AGENDAR = 'https://www.googleapis.com/auth/calendar.events';
export const ZONA = 'America/Bogota';
export const OFFSET = '-05:00';
export const MIN_DURACION = 5;
export const MAX_DURACION = 720;          // 12 horas
export const DURACION_POR_DEFECTO = 60;

const limpiar = (t, max) => String(t ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

/** Fecha AAAA-MM-DD real o null. */
export function fechaReal(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const d = new Date(`${valor}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== valor ? null : valor;
}

/** «15:30» o «9:05» → «15:30» / «09:05»; null si no es una hora de 24 h. */
export function horaReal(valor) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(valor ?? '').trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

export const sumarDiasFecha = (fecha, n) => {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * Valida y limpia un evento.
 * @param {object} e  { titulo, fecha, hora, duracion_min, todo_el_dia, descripcion }
 * @param {{ hoy: string }} ctx  hoy = AAAA-MM-DD de Bogotá (no se agenda en el pasado)
 * @returns {{ ok: true, evento: object } | { ok: false, error: 'titulo'|'fecha'|'pasado'|'hora'|'duracion' }}
 */
export function validarEvento(e, { hoy } = {}) {
  const titulo = limpiar(e?.titulo, 120).replace(/\n/g, ' ');
  if (titulo.length < 2) return { ok: false, error: 'titulo' };
  const fecha = fechaReal(e?.fecha);
  if (!fecha) return { ok: false, error: 'fecha' };
  if (hoy && fecha < hoy) return { ok: false, error: 'pasado' };
  const todo = e?.todo_el_dia === true;
  const descripcion = limpiar(e?.descripcion, 500) || null;
  if (todo) return { ok: true, evento: { titulo, fecha, hora: null, duracion_min: null, todo_el_dia: true, descripcion } };
  const hora = horaReal(e?.hora);
  if (!hora) return { ok: false, error: 'hora' };
  const d = e?.duracion_min == null || e?.duracion_min === '' ? DURACION_POR_DEFECTO : Math.round(Number(e.duracion_min));
  if (!Number.isFinite(d) || d < MIN_DURACION || d > MAX_DURACION) return { ok: false, error: 'duracion' };
  if (hoy && fecha === hoy && e?.ahora && hora < e.ahora) return { ok: false, error: 'pasado' };
  return { ok: true, evento: { titulo, fecha, hora, duracion_min: d, todo_el_dia: false, descripcion } };
}

export const MENSAJES_EVENTO = {
  titulo: 'Ponle un título al evento (al menos 2 letras).',
  fecha: 'Elige una fecha válida.',
  pasado: 'Esa fecha u hora ya pasó. Elige una futura.',
  hora: 'Elige la hora de inicio (formato 24 h, por ejemplo 15:30).',
  duracion: `La duración debe estar entre ${MIN_DURACION} y ${MAX_DURACION} minutos.`,
};

/** Inicio y fin de un evento con hora, como texto con desfase de Bogotá: { inicio, fin } = «2026-12-01T15:00:00-05:00». */
export function inicioFin(evento) {
  const [h, m] = evento.hora.split(':').map(Number);
  const total = h * 60 + m + evento.duracion_min;
  const dias = Math.floor(total / 1440);
  const resto = total % 1440;
  const hh = String(Math.floor(resto / 60)).padStart(2, '0');
  const mm = String(resto % 60).padStart(2, '0');
  return { inicio: `${evento.fecha}T${evento.hora}:00${OFFSET}`, fin: `${sumarDiasFecha(evento.fecha, dias)}T${hh}:${mm}:00${OFFSET}` };
}

/** Cuerpo para la API de Google Calendar (events.insert). Sin invitados, sin videollamada, marcado como creado desde Lumora. */
export function cuerpoGoogle(evento) {
  const base = { summary: evento.titulo, ...(evento.descripcion ? { description: evento.descripcion } : {}), extendedProperties: { private: { origen: 'lumora' } } };
  if (evento.todo_el_dia) return { ...base, start: { date: evento.fecha }, end: { date: sumarDiasFecha(evento.fecha, 1) } };
  const { inicio, fin } = inicioFin(evento);
  return { ...base, start: { dateTime: inicio, timeZone: ZONA }, end: { dateTime: fin, timeZone: ZONA } };
}

/**
 * Eventos con hora de ese día que se cruzan con el nuevo (los de todo el día no estorban).
 * @param {object} evento  Evento validado
 * @param {Array<{inicio:string, fin?:string|null, titulo:string}>} delDia  Filas de agenda_hoy de la misma fecha
 */
export function choques(evento, delDia) {
  if (evento.todo_el_dia) return [];
  const { inicio, fin } = inicioFin(evento);
  const a = new Date(inicio).getTime(), b = new Date(fin).getTime();
  return (delDia ?? []).filter(x => {
    if (!x?.inicio) return false;
    const i = new Date(x.inicio).getTime();
    const f = x.fin ? new Date(x.fin).getTime() : i + 3600000;
    if (f - i >= 86400000 && f % 86400000 === i % 86400000) return false;     // todo el día
    return i < b && f > a;
  });
}

/** Calendarios donde se puede agendar: activos, con cuenta conectada que concedió el permiso de escribir eventos. */
export function calendariosEscribibles(fuentes, cuentas) {
  const buenas = new Set((cuentas ?? []).filter(c => c?.estado === 'activa' && Array.isArray(c?.scopes) && c.scopes.includes(SCOPE_AGENDAR)).map(c => c.id));
  return (fuentes ?? []).filter(f => f?.estado === 'activa' && f?.cuenta_id && buenas.has(f.cuenta_id))
    .map(f => ({ calendario_id: f.calendario_id, nombre: f.nombre, frente_id: f.frente_id ?? null }));
}

/** Calendario que se propone por defecto: el del frente pedido, si no el primero. */
export function calendarioPorDefecto(calendarios, frenteId) {
  return (calendarios ?? []).find(c => frenteId && c.frente_id === frenteId) ?? (calendarios ?? [])[0] ?? null;
}
