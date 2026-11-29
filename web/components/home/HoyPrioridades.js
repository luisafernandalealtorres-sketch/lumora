'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import { createClient } from '@/lib/supabase/client';
import { alternarPendiente, crearPendiente, validarPendiente } from '@/lib/data/acciones';
import { frenteDeSlug } from '@/lib/domain/frentesMap';
import { frenteInicial } from '@/lib/domain/formularios';
import Pendientes from '@/components/Pendientes';
import timer from '@/components/timer/Timer.module.css';
import BloqueEstado from './BloqueEstado';
import EjemploVacio from '@/components/ui/EjemploVacio';
import { EJEMPLOS } from '@/lib/domain/ejemplos';
import { ActividadReciente } from './Bloques';
import estilos from './Home.module.css';

// Alta rápida dentro de Hoy cuando todavía no hay pendientes: en vez de una superficie vacía, el bloque es útil desde el primer momento.
function AltaRapida({ frentes }) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [frente, setFrente] = useState(frenteInicial('miDiaPendiente'));
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  async function enviar(e) {
    e.preventDefault();
    const v = validarPendiente({ texto, frente, fechaLimite: '' });
    if (!v.ok) { setError(v.error); return; }
    setError(null); setEnviando(true);
    try { await crearPendiente(createClient(), v.valor); setTexto(''); router.refresh(); } catch { setError('No se pudo guardar. Intenta de nuevo.'); } finally { setEnviando(false); }
  }
  return (
    <>
    {!texto && <EjemploVacio titulo={EJEMPLOS.pendiente.texto} onUsar={() => setTexto(EJEMPLOS.pendiente.texto)} />}
    <form className={estilos.altaRapida} onSubmit={enviar}>
      <label className={timer.campo}>Escribe tu primer pendiente
        <input type="text" value={texto} onChange={e => setTexto(e.target.value)} maxLength={200} placeholder="¿Qué necesitas hacer?" />
      </label>
      <label className={timer.campo}>Frente
        <select value={frente} onChange={e => setFrente(e.target.value)}>{frentes.map(f => <option key={f.slug} value={f.slug}>{f.nombre}</option>)}</select>
      </label>
      <button type="submit" className={`${timer.boton} ${timer.primario}`} disabled={enviando}>Agregar</button>
      {error && <p className={timer.nota} role="alert">{error}</p>}
    </form>
    </>
  );
}

// E. Hoy: prioridades (vencidos, vencen hoy y los abiertos más antiguos), «Todos los pendientes» (componente heredado intacto),
// y la actividad reciente (la agenda y los correos tienen su propia tarjeta: AgendaHoy y CorreosHoy). Sin registros, el bloque es compacto y útil.
export default function HoyPrioridades({ prioridades, resumen, errorPendientes, frentes, pendientesInicial, metas, actividad, ahoraMs, filtro = null }) {
  const router = useRouter();
  const [hechos, setHechos] = useState({});          // optimista: id → hecho
  const [error, setError] = useState(null);
  const sinPendientes = !errorPendientes && resumen.estado === 'sin_registros';

  async function alternar(item) {
    const actual = hechos[item.id] ?? item.hecho;
    setHechos({ ...hechos, [item.id]: !actual }); setError(null);
    try { await alternarPendiente(createClient(), { ...item, hecho: actual }); router.refresh(); }
    catch { setHechos({ ...hechos, [item.id]: actual }); setError('No se pudo actualizar el pendiente. Intenta de nuevo.'); }
  }

  return (
    <Card as="section" id="home-hoy" titulo="Hoy" icono="check" className={estilos.bloque}
      accion={!errorPendientes && resumen.estado === 'datos' ? <Chip tono="neutro" tamano="sm">{resumen.completadosHoy} completados hoy</Chip> : null}>
      <h3 className={estilos.subtitulo}>Prioridades</h3>
      {errorPendientes ? <BloqueEstado estado="error_lectura" detalle="No se pudieron leer los pendientes." />
        : sinPendientes && filtro?.hayOtros ? <BloqueEstado estado="sin_registros" compacto detalle={`No tienes pendientes de ${filtro.nombre}. Los de otros frentes no se muestran con este filtro.`} />
        : sinPendientes ? (
          <>
            <BloqueEstado estado="sin_registros" compacto detalle="Aún no tienes pendientes." />
            <AltaRapida frentes={frentes} />
          </>
        )
        : prioridades.items.length === 0 ? <BloqueEstado estado="datos" compacto detalle="Todos tus pendientes están completados." />
        : (
          <ul className={estilos.prioridades}>
            {prioridades.items.map(p => {
              const hecho = hechos[p.id] ?? p.hecho;
              return (
                <li key={p.id} data-urgencia={p.urgencia} className={hecho ? estilos.hecho : ''}>
                  <label className={estilos.casilla}>
                    <input type="checkbox" checked={hecho} onChange={() => alternar(p)} />
                    <span>{p.texto}</span>
                  </label>
                  <span className={estilos.prioridadMeta}>
                    <Chip frente={frenteDeSlug(p.frente).id === 'sin-asignar' ? undefined : frenteDeSlug(p.frente).id} tamano="sm">{frenteDeSlug(p.frente).nombre}</Chip>
                    <span className={p.urgencia === 'vencido' ? estilos.vencido : estilos.nota}>{p.motivo}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      {error && <p className={estilos.nota} role="alert">{error}</p>}
      {prioridades.ocultos > 0 && <p className={estilos.nota}>{prioridades.ocultos} más en «Todos los pendientes».</p>}
      {!sinPendientes && <button type="button" className={estilos.enlaceBoton} onClick={() => window.dispatchEvent(new CustomEvent('home:accion', { detail: 'pendiente' }))}>+ Nuevo pendiente</button>}

      {!errorPendientes && !sinPendientes && (
        <details className={estilos.plegable}>
          <summary>Todos los pendientes ({resumen.abiertos} abiertos)</summary>
          <Pendientes key={pendientesInicial.map(p => `${p.id}${p.hecho ? 1 : 0}`).join()} frentes={frentes} inicial={pendientesInicial} metas={metas} />
        </details>
      )}
      {actividad.length > 0 ? (
        <details className={estilos.plegable}>
          <summary>Actividad reciente</summary>
          <ActividadReciente items={actividad} ahoraMs={ahoraMs} />
        </details>
      ) : <p className={estilos.filaCompacta}><b>Actividad reciente:</b> sin registros todavía.</p>}
    </Card>
  );
}
