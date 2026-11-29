import Chip from '@/components/ui/Chip';
import { NO_FILTRABLE, avisoOcultos } from '@/lib/domain/filtroHome';
import estilos from './Home.module.css';

// Aviso de que Home está filtrado por un frente: dice cuál, qué no se muestra (de otros frentes o sin asignar) y qué no se puede filtrar.
// Con esto el filtro nunca esconde cosas sin que se note.
export default function FiltroActivo({ nombre, ocultos, onQuitar }) {
  const avisos = [
    avisoOcultos(ocultos.agenda, 'evento', 'eventos'),
    avisoOcultos(ocultos.correos, 'correo', 'correos'),
    avisoOcultos(ocultos.pendientes, 'pendiente', 'pendientes'),
  ].filter(Boolean);
  const sinAsignar = ocultos.sinAsignarAgenda + ocultos.sinAsignarCorreos;
  return (
    <section className={estilos.filtroActivo} aria-label="Filtro de frente activo" role="status">
      <div className={estilos.filtroCabeza}>
        <Chip tono="primario" tamano="sm">Frente: {nombre}</Chip>
        <span>Home muestra solo lo de este frente.</span>
        <button type="button" className={estilos.filtroQuitar} onClick={onQuitar}>Quitar filtro</button>
      </div>
      {avisos.length > 0 && <ul className={estilos.filtroLista}>{avisos.map(a => <li key={a}>{a}</li>)}</ul>}
      {sinAsignar > 0 && <p className={estilos.nota}>Los eventos y correos «sin asignar» solo aparecen sin filtro: asígnales un frente moviéndolos al calendario o la etiqueta de ese frente.</p>}
      <p className={estilos.nota}>No tienen frente y no cambian: {NO_FILTRABLE.join(', ')}.</p>
    </section>
  );
}
