'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { hoyBogota } from '@/lib/format';
import { validarEvento, choques, calendarioPorDefecto, MENSAJES_EVENTO, MAX_DURACION } from '@/lib/domain/eventos';
import estilos from './NuevoEvento.module.css';

const DURACIONES = [15, 30, 45, 60, 90, 120, 180];
const horaDe = iso => new Date(iso).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });

/** Mensaje claro para el código de error que devuelve la función del servidor (nunca el texto interno). */
export function mensajeDeErrorEvento(codigo) {
  if (MENSAJES_EVENTO[codigo]) return MENSAJES_EVENTO[codigo];
  if (codigo === 'sin_permiso_agendar') return 'Esa cuenta no tiene activado «agendar». Actívalo en Conexiones.';
  if (codigo === 'calendario') return 'Elige un calendario válido.';
  if (codigo === 'sin_sesion') return 'Tu sesión expiró. Vuelve a entrar.';
  if (codigo === 'cuenta') return 'No pude conectar con Google. Intenta de nuevo; si sigue, reconecta la cuenta en Conexiones.';
  return 'No se pudo crear el evento. No se creó nada; intenta de nuevo.';
}

/** Crea el evento con la función del servidor (sesión de Luisa). Devuelve { ok } o { error: codigo }. */
export async function crearEvento(supabase, cuerpo) {
  const { data, error } = await supabase.functions.invoke('crear-evento', { body: cuerpo });
  if (!error && data?.ok) return { ok: true, data };
  let codigo = data?.error;
  if (!codigo && error?.context?.json) { try { codigo = (await error.context.json())?.error; } catch { /* sin cuerpo */ } }
  return { error: codigo ?? 'desconocido' };
}

// Formulario para crear un evento. Solo crea (sin invitados, sin mover ni borrar). Avisa si se cruza con algo de la agenda.
//   calendarios: donde se puede agendar · agenda: filas de agenda_hoy (para avisar choques) · onCerrar: cierra el formulario
export default function NuevoEvento({ calendarios, agenda, onCerrar, onCreado = null, inicial = null }) {
  const router = useRouter();
  const hoy = hoyBogota();
  const [f, setF] = useState(() => ({
    titulo: inicial?.titulo ?? '', fecha: inicial?.fecha ?? hoy, hora: inicial?.hora ?? '09:00', duracion: String(inicial?.duracion_min ?? 60),
    todo: inicial?.todo_el_dia === true, descripcion: inicial?.descripcion ?? '', calendario: calendarioPorDefecto(calendarios, inicial?.frente)?.calendario_id ?? '',
  }));
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState('');

  const validado = useMemo(() => validarEvento({ titulo: f.titulo || 'xx', fecha: f.fecha, hora: f.hora, duracion_min: f.duracion, todo_el_dia: f.todo }, { hoy }), [f, hoy]);
  const cruces = useMemo(() => (validado.ok ? choques(validado.evento, (agenda ?? []).filter(e => e.fecha === f.fecha)) : []), [validado, agenda, f.fecha]);
  const cambiar = c => { setF(x => ({ ...x, ...c })); setError(''); };

  async function crear(e) {
    e.preventDefault();
    const v = validarEvento({ titulo: f.titulo, fecha: f.fecha, hora: f.hora, duracion_min: f.duracion, todo_el_dia: f.todo, descripcion: f.descripcion }, { hoy });
    if (!v.ok) return setError(MENSAJES_EVENTO[v.error]);
    if (!f.calendario) return setError(mensajeDeErrorEvento('calendario'));
    setOcupado(true); setError('');
    const r = await crearEvento(createClient(), { ...v.evento, calendario_id: f.calendario });
    setOcupado(false);
    if (r.error) return setError(mensajeDeErrorEvento(r.error));
    const texto = `Evento «${v.evento.titulo}» creado en ${calendarios.find(c => c.calendario_id === f.calendario)?.nombre ?? 'tu calendario'}.`;
    router.refresh();
    if (onCreado) return onCreado(texto);
    setHecho(texto);
    setTimeout(() => onCerrar?.(), 1800);
  }

  if (!calendarios.length) {
    return (
      <div className={estilos.formulario} role="note">
        <p className={estilos.sub}>Para crear eventos, activa «agendar» en una de tus cuentas de Google.</p>
        <div className={estilos.acciones}>
          <Link href="/conexiones" className={`${estilos.boton} ${estilos.primario}`}>Ir a Conexiones</Link>
          <button type="button" className={estilos.boton} onClick={onCerrar}>Cerrar</button>
        </div>
      </div>
    );
  }

  return (
    <form className={estilos.formulario} onSubmit={crear} aria-label="Nuevo evento">
      <label className={estilos.campo}>Título
        <input type="text" maxLength={120} value={f.titulo} placeholder="Reunión con Juan" onChange={e => cambiar({ titulo: e.target.value })} autoFocus />
      </label>
      <div className={estilos.dos}>
        <label className={estilos.campo}>Fecha<input type="date" min={hoy} value={f.fecha} onChange={e => cambiar({ fecha: e.target.value })} /></label>
        <label className={estilos.campo}>Hora<input type="time" value={f.hora} disabled={f.todo} onChange={e => cambiar({ hora: e.target.value })} /></label>
      </div>
      <div className={estilos.dos}>
        <label className={estilos.campo}>Duración
          <select value={f.duracion} disabled={f.todo} onChange={e => cambiar({ duracion: e.target.value })}>
            {DURACIONES.map(d => <option key={d} value={d}>{d >= 60 ? `${d / 60} h` : `${d} min`}</option>)}
            {!DURACIONES.includes(Number(f.duracion)) && Number(f.duracion) <= MAX_DURACION && <option value={f.duracion}>{f.duracion} min</option>}
          </select>
        </label>
        <label className={`${estilos.campo} ${estilos.marca}`}><input type="checkbox" checked={f.todo} onChange={e => cambiar({ todo: e.target.checked })} /> Todo el día</label>
      </div>
      <label className={estilos.campo}>Calendario
        <select value={f.calendario} onChange={e => cambiar({ calendario: e.target.value })}>
          {calendarios.map(c => <option key={c.calendario_id} value={c.calendario_id}>{c.nombre}</option>)}
        </select>
      </label>
      <label className={estilos.campo}>Nota (opcional)
        <textarea rows={2} maxLength={500} value={f.descripcion} onChange={e => cambiar({ descripcion: e.target.value })} />
      </label>
      {cruces.length > 0 && (
        <p className={estilos.aviso} role="status">
          Se cruza con: {cruces.map(x => `${x.titulo} (${horaDe(x.inicio)})`).join(', ')}. Puedes crearlo igual.
        </p>
      )}
      <p className={estilos.sub}>Se crea solo el evento: no se invita a nadie ni se envía ningún correo.</p>
      {error && <p className={estilos.error} role="alert">{error}</p>}
      {hecho && <p className={estilos.exito} role="status">{hecho}</p>}
      <div className={estilos.acciones}>
        <button type="submit" className={`${estilos.boton} ${estilos.primario}`} disabled={ocupado || !!hecho}>Crear evento</button>
        <button type="button" className={estilos.boton} onClick={onCerrar}>Cancelar</button>
      </div>
    </form>
  );
}
