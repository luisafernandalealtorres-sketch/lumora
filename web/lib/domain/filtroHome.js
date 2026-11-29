// Filtro de frente de Home. Lógica pura.
//
// Con un frente de diseño activo (?frente=tanku), Home muestra solo lo que pertenece a ese frente: agenda, correos, pendientes, metas,
// gastos, pagos recurrentes y notas. Lo que NO tiene frente (hábitos, jornada, Focus, presupuestos por categoría) no se filtra y se dice.
// Nada desaparece sin aviso: se cuenta lo que el filtro oculta y lo que está «sin asignar».
import { frenteDeSlug, filtrarPorFrente } from './frentesMap.js';

/** Lo que Home no puede filtrar por frente (para decirlo en el aviso). */
export const NO_FILTRABLE = ['Focus', 'Life Pulse', 'hábitos', 'jornada', 'presupuestos'];

const delFrente = (filas, frente) => (filas ?? []).filter(f => f?.frente_id === frente);

/**
 * @param {object} datos  Los datos de Home (pendientes, metas, hitos, gastos, presupuestos, recurrentes, notas, agenda, correos, …)
 * @param {string|null} frente  Id de frente de diseño ('tanku', 'ticketcode', …) o null para todos
 * @returns {{ datos: object, activo: boolean, ocultos: { agenda: number, correos: number, sinAsignarAgenda: number, sinAsignarCorreos: number, pendientes: number } }}
 */
export function filtrarHome(datos, frente) {
  const vacio = { agenda: 0, correos: 0, sinAsignarAgenda: 0, sinAsignarCorreos: 0, pendientes: 0 };
  if (!frente) return { datos, activo: false, ocultos: vacio };

  const metas = datos.metas ? filtrarPorFrente(datos.metas, frente) : datos.metas;
  const idsMetas = new Set((metas ?? []).map(m => m.id));
  const pendientes = datos.pendientes ? filtrarPorFrente(datos.pendientes, frente) : datos.pendientes;
  const agenda = datos.agenda ? delFrente(datos.agenda, frente) : datos.agenda;
  const correos = datos.correos ? delFrente(datos.correos, frente) : datos.correos;

  const filtrado = {
    ...datos,
    pendientes,
    metas,
    hitos: datos.hitos ? datos.hitos.filter(h => idsMetas.has(h.meta_id)) : datos.hitos,
    gastos: datos.gastos ? filtrarPorFrente(datos.gastos, frente) : datos.gastos,
    recurrentes: datos.recurrentes ? filtrarPorFrente(datos.recurrentes, frente) : datos.recurrentes,
    notas: datos.notas ? filtrarPorFrente(datos.notas, frente) : datos.notas,
    // Los presupuestos son por categoría, no por frente: comparar un gasto filtrado contra un presupuesto global confundiría.
    presupuestos: datos.presupuestos ? [] : datos.presupuestos,
    agenda,
    correos,
  };
  const sinFrente = filas => (filas ?? []).filter(f => !f?.frente_id).length;
  return {
    datos: filtrado,
    activo: true,
    ocultos: {
      agenda: Math.max(0, (datos.agenda?.length ?? 0) - (agenda?.length ?? 0)),
      correos: Math.max(0, (datos.correos?.length ?? 0) - (correos?.length ?? 0)),
      sinAsignarAgenda: sinFrente(datos.agenda),
      sinAsignarCorreos: sinFrente(datos.correos),
      pendientes: Math.max(0, (datos.pendientes?.length ?? 0) - (pendientes?.length ?? 0)),
    },
  };
}

/** Frente de diseño de un pendiente (por si hace falta comparar). */
export const frenteDePendiente = p => frenteDeSlug(p?.frente).id;

/** Aviso corto de lo que se oculta, o '' si no hay nada que avisar. «n eventos sin asignar no se muestran» */
export function avisoOcultos(n, singular, plural, motivo = 'de otros frentes o sin asignar') {
  if (!n) return '';
  return `${n} ${n === 1 ? singular : plural} ${motivo} ${n === 1 ? 'no se muestra' : 'no se muestran'}.`;
}
