import Chip from './Chip';
import estilos from './EjemploVacio.module.css';

// Tarjeta de ejemplo para una pantalla vacía. No es un dato real: va marcada «Ejemplo», con estilo apagado, y «Usar este ejemplo»
// copia sus valores al formulario para que Luisa los cambie por los suyos. No guarda nada por sí sola.
//   titulo: lo principal del ejemplo · lineas: detalles cortos · onUsar: copia el ejemplo al formulario
export default function EjemploVacio({ titulo, lineas = [], onUsar, textoBoton = 'Usar este ejemplo' }) {
  return (
    <aside className={estilos.ejemplo} aria-label="Ejemplo: no son tus datos" data-ejemplo="true">
      <div className={estilos.cabeza}>
        <Chip tono="neutro" tamano="sm">Ejemplo</Chip>
        <span className={estilos.aviso}>No son tus datos</span>
      </div>
      <p className={estilos.titulo}>{titulo}</p>
      {lineas.length > 0 && <ul className={estilos.lineas}>{lineas.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      <button type="button" className={estilos.boton} onClick={onUsar}>{textoBoton}</button>
    </aside>
  );
}
