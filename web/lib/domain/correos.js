// Correos para revisar en Home: estado honesto de la fuente y lista visible. Lógica pura.
//
// Los correos llegan a `correos_recientes` desde la sincronización de Gmail (solo lectura). Como con la agenda, un vacío no
// siempre significa «bandeja limpia»:
//   'datos'          hay correos por revisar
//   'sin_registros'  la sincronización es reciente y no hay no leídos (bandeja al día)
//   'desactualizada' la última sincronización es vieja: NO se afirma que no haya correos
//   'no_conectada'   ninguna cuenta tiene activados los correos, o todavía no se sincronizó nunca
//   'error'          la lectura falló (nunca se convierte en vacío)

export const SCOPE_CORREO = 'https://www.googleapis.com/auth/gmail.readonly';
export const SCOPE_GESTIONAR = 'https://www.googleapis.com/auth/gmail.modify';   // incluye leer
export const VIGENCIA_HORAS = 14;   // la sincronización corre a las 6:00, 12:00 y 17:00: el hueco más largo es de 13 h
export const MAX_VISIBLES = 5;

/** Cuentas activas que dieron el permiso de leer Gmail. */
export const cuentasConCorreo = cuentas => (cuentas ?? []).filter(c => c?.estado === 'activa' && Array.isArray(c?.scopes) && (c.scopes.includes(SCOPE_CORREO) || c.scopes.includes(SCOPE_GESTIONAR)));

/**
 * @param {object} p
 * @param {Array|null} p.filas     Filas de correos_recientes (null si la lectura falló)
 * @param {Array} p.cuentas        Filas de google_cuentas: { id, estado, scopes }
 * @param {Array} p.estados        Filas de correos_estado: { cuenta_id, ultima_sincronizacion, ultimo_error }
 * @param {any}   [p.error]        Error de lectura
 * @param {number} p.ahoraMs
 */
export function estadoCorreos({ filas, cuentas, estados, error = null, ahoraMs, vigenciaH = VIGENCIA_HORAS }) {
  const base = { ultima: null, vencida: false, activadas: 0, conError: 0 };
  if (error || !Array.isArray(filas)) return { ...base, estado: 'error' };
  const activas = cuentasConCorreo(cuentas);
  const ids = new Set(activas.map(c => c.id));
  const propios = (estados ?? []).filter(e => ids.has(e.cuenta_id));
  const ultima = propios.reduce((m, e) => (e.ultima_sincronizacion && (!m || e.ultima_sincronizacion > m) ? e.ultima_sincronizacion : m), null);
  const resumen = { ...base, activadas: activas.length, conError: propios.filter(e => e.ultimo_error).length, ultima };
  const hay = filas.length > 0;
  if (activas.length === 0) return { ...resumen, estado: hay ? 'datos' : 'no_conectada' };
  if (!ultima) return { ...resumen, estado: hay ? 'datos' : 'no_conectada', sinSincronizar: true };
  const vencida = ahoraMs - new Date(ultima).getTime() > vigenciaH * 3600000;
  if (hay) return { ...resumen, estado: 'datos', vencida };
  return { ...resumen, estado: vencida ? 'desactualizada' : 'sin_registros', vencida };
}

/** Los más recientes primero, limitados y opcionalmente a un frente. `mas` es cuántos quedaron fuera. */
export function correosVisibles(filas, { limite = MAX_VISIBLES, frenteId = null } = {}) {
  const lista = [...(filas ?? [])]
    .filter(c => !frenteId || c.frente_id === frenteId)
    .sort((a, b) => new Date(b.recibido_en).getTime() - new Date(a.recibido_en).getTime());
  return { items: lista.slice(0, limite), mas: Math.max(0, lista.length - limite), total: lista.length };
}
