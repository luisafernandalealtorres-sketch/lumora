// Preferencias de Lu en este dispositivo (se guardan en el navegador, no en la base). Lógica pura.
// enter: 'auto' (celular: salto de línea · computador: envía), 'enviar' o 'salto'. sugerencias: mostrar las sugerencias del saludo.

export const CLAVE_PREFS_LU = 'lu:preferencias';
export const PREFS_LU_INICIALES = { enter: 'auto', sugerencias: true };
export const OPCIONES_ENTER = [
  { id: 'auto', nombre: 'Automático', detalle: 'En el celular Enter hace salto de línea; en el computador envía.' },
  { id: 'enviar', nombre: 'Enter envía', detalle: 'Enter envía el mensaje; Shift+Enter hace salto de línea.' },
  { id: 'salto', nombre: 'Enter hace salto de línea', detalle: 'Solo el botón de enviar envía el mensaje.' },
];

/** Preferencias válidas a partir de lo guardado (cualquier cosa rara vuelve al valor inicial). */
export function normalizarPrefsLu(v) {
  const o = v && typeof v === 'object' ? v : {};
  return {
    enter: OPCIONES_ENTER.some(x => x.id === o.enter) ? o.enter : PREFS_LU_INICIALES.enter,
    sugerencias: typeof o.sugerencias === 'boolean' ? o.sugerencias : PREFS_LU_INICIALES.sugerencias,
  };
}

/** ¿Enter envía? Depende de la preferencia y, en automático, de si el dispositivo es táctil. */
export const enterEnvia = (prefs, tactil) => (prefs.enter === 'enviar' ? true : prefs.enter === 'salto' ? false : !tactil);

export function leerPrefsLu(almacen) {
  try { return normalizarPrefsLu(JSON.parse(almacen.getItem(CLAVE_PREFS_LU) ?? 'null')); } catch { return { ...PREFS_LU_INICIALES }; }
}

export function guardarPrefsLu(almacen, prefs) {
  try { almacen.setItem(CLAVE_PREFS_LU, JSON.stringify(normalizarPrefsLu(prefs))); return true; } catch { return false; }
}

/** Gasto del mes frente al tope, en texto: «US$ 0,42 de US$ 4,00 (11 %)». Sin datos = null (nunca 0). */
export function resumenUso(gastadoUsd, topeUsd) {
  const g = Number(gastadoUsd), t = Number(topeUsd);
  if (gastadoUsd === null || gastadoUsd === undefined || !Number.isFinite(g) || !Number.isFinite(t) || t <= 0) return null;
  const usd = n => `US$ ${n.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return { fraccion: Math.min(1, g / t), porcentaje: Math.round((g / t) * 100), texto: `${usd(g)} de ${usd(t)}` };
}
