import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import { haceCuanto } from '@/lib/domain/agenda';
import { correosVisibles } from '@/lib/domain/correos';
import BloqueEstado from './BloqueEstado';
import estilos from './Home.module.css';

function Lista({ items, ahoraMs }) {
  return (
    <ul className={estilos.correos}>
      {items.map(c => (
        <li key={c.id}>
          <span className={estilos.correoDe}>
            {c.remitente_nombre ?? c.remitente_correo ?? 'Remitente desconocido'}
            {c.frente_id ? <Chip frente={c.frente_id} tamano="sm" /> : <Chip tono="neutro" tamano="sm">Sin asignar</Chip>}
          </span>
          <span className={estilos.correoAsunto}>{c.asunto}</span>
          {c.fragmento && <p className={estilos.agendaDetalle}>{c.fragmento}</p>}
          <span className={estilos.nota}>{haceCuanto(c.recibido_en, ahoraMs)}</span>
        </li>
      ))}
    </ul>
  );
}

// Correos para revisar: no leídos de la bandeja de entrada (solo lectura). Estados honestos, como la agenda (ver lib/domain/correos.js).
//   correos: filas de correos_recientes · info: resultado de estadoCorreos · nota: texto de sincronización
export default function CorreosHoy({ correos, info, nota, ahoraMs, filtro = null }) {
  const { items, mas, total } = correosVisibles(correos);
  return (
    <Card as="section" id="home-correos" titulo="Correos para revisar" icono="mail" className={estilos.bloque}
      accion={info.estado === 'datos' ? <Chip tono="neutro" tamano="sm">{total} sin leer</Chip> : null}>
      {info.estado === 'error' ? <BloqueEstado estado="error_lectura" detalle="No se pudieron leer los correos." />
        : info.estado === 'no_conectada' ? <BloqueEstado estado="no_conectada" detalle={info.sinSincronizar ? 'Los correos están activados pero todavía no se han sincronizado. Esto no significa que no tengas correos.' : 'Ninguna cuenta tiene activados los correos. Actívalos en Conexiones. Esto no significa que no tengas correos.'} />
        : info.estado === 'desactualizada' ? <BloqueEstado estado="no_conectada" detalle="La última sincronización es vieja, así que no sabemos si tienes correos por revisar." />
        : info.estado === 'sin_registros' ? <p className={estilos.nota}>Bandeja al día: sin correos sin leer en las cuentas sincronizadas.</p>
        : filtro && total === 0 ? <p className={estilos.nota}>Sin correos sin leer de {filtro.nombre}.{filtro.ocultos > 0 ? ` Hay ${filtro.ocultos} de otros frentes o sin asignar que no se muestran.` : ''}</p>
        : <Lista items={items} ahoraMs={ahoraMs} />}

      {info.estado === 'datos' && info.vencida && <p className={estilos.nota} role="note">Esta lista puede estar desactualizada.</p>}

      {mas > 0 && info.estado === 'datos' && (
        <details className={estilos.plegable}>
          <summary>Ver {mas} más</summary>
          <Lista items={correosVisibles(correos, { limite: 25 }).items.slice(items.length)} ahoraMs={ahoraMs} />
        </details>
      )}

      {nota && <p className={estilos.nota}>{nota}</p>}
    </Card>
  );
}
