// Mis proyectos: reglas para renombrar, crear y archivar los frentes (tabla `frentes`). Lógica pura.
//
// El `slug` de un proyecto NO cambia nunca (otras tablas apuntan a él): solo se cambia el nombre y se archiva.
// Un proyecto nuevo lleva su ÁREA como prefijo del slug (`familia-mascotas`); así Home, el Panel y los colores lo ubican
// solos en TANKU, TICKETCODE, Personal, Salud, Familia u Otros (ver frentesMap.js). Archivar no borra nada.
import { FRENTES_DISENO, frenteDeSlug, SIN_ASIGNAR } from './frentesMap.js';

export const AREAS = FRENTES_DISENO.map(f => ({ id: f.id, nombre: f.nombre }));
export const MIN_NOMBRE = 2;
export const MAX_NOMBRE = 60;

/** `grupo` de la tabla (3 valores de la base) a partir del área de diseño. */
export const grupoDeArea = area => (area === 'ticketcode' || area === 'tanku' ? area : 'personal');

export const areaValida = area => AREAS.some(a => a.id === area);

const limpiar = t => String(t ?? '').replace(/\s+/g, ' ').trim();
const clave = t => limpiar(t).toLowerCase();

/** «Mascotas del jardín» → «mascotas-del-jardin» (sin tildes, solo minúsculas, números y guiones). */
export function slugificar(texto, max = 40) {
  return limpiar(texto)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, max).replace(/-+$/g, '');
}

/** Slug nuevo `<área>-<nombre>`; si ya existe, agrega -2, -3… Devuelve null si el nombre no deja ningún carácter útil. */
export function slugDeProyecto(area, nombre, existentes = []) {
  const base = slugificar(nombre);
  if (!areaValida(area) || !base) return null;
  const usados = new Set(existentes);
  let slug = `${area}-${base}`;
  for (let n = 2; usados.has(slug); n++) slug = `${area}-${base}-${n}`;
  return slug;
}

/**
 * Valida un nombre de proyecto.
 * @param {string} nombre
 * @param {Array<{slug:string,nombre:string}>} frentes  Todos los proyectos (también los archivados)
 * @param {string} [slugActual]  Al renombrar: el propio proyecto, que puede conservar su nombre
 * @returns {{ ok: true, nombre: string } | { ok: false, error: 'corto'|'largo'|'repetido' }}
 */
export function validarNombre(nombre, frentes, slugActual = null) {
  const n = limpiar(nombre);
  if (n.length < MIN_NOMBRE) return { ok: false, error: 'corto' };
  if (n.length > MAX_NOMBRE) return { ok: false, error: 'largo' };
  if ((frentes ?? []).some(f => f.slug !== slugActual && clave(f.nombre) === clave(n))) return { ok: false, error: 'repetido' };
  return { ok: true, nombre: n };
}

export const MENSAJES_NOMBRE = {
  corto: `El nombre necesita al menos ${MIN_NOMBRE} letras.`,
  largo: `El nombre puede tener hasta ${MAX_NOMBRE} caracteres.`,
  repetido: 'Ya tienes un proyecto con ese nombre.',
};

/** Siguiente número de orden (para ponerlo al final de la lista). */
export const ordenSiguiente = frentes => Math.max(0, ...(frentes ?? []).map(f => Number(f.orden) || 0)) + 1;

/** Mensaje claro para un error de la base al renombrar, crear o archivar (nunca el texto interno). */
export function mensajeDeErrorProyecto(error) {
  const c = String(error?.code ?? '');
  if (c === '23505') return 'Ya existe un proyecto con ese nombre.';
  if (c === '42501') return 'Solo la persona propietaria de la app puede cambiar los proyectos.';
  if (c === '23514') return 'Ese nombre no es válido.';
  return 'No se pudo guardar el cambio. Intenta de nuevo.';
}

/** Proyectos agrupados por área, en el orden de las áreas; dentro de cada una, por `orden`. Los archivados van marcados. */
export function proyectosPorArea(frentes) {
  const grupos = [...FRENTES_DISENO, SIN_ASIGNAR].map(f => ({ area: { id: f.id, nombre: f.nombre }, proyectos: [] }));
  for (const f of frentes ?? []) {
    const a = frenteDeSlug(f.slug);
    grupos.find(g => g.area.id === a.id).proyectos.push({ slug: f.slug, nombre: f.nombre, orden: f.orden ?? 0, archivado: f.archivado === true });
  }
  for (const g of grupos) g.proyectos.sort((x, y) => x.orden - y.orden || x.nombre.localeCompare(y.nombre));
  return grupos.filter(g => g.proyectos.length > 0);
}
