'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Pantalla from '@/components/ui/Pantalla';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import {
  AREAS, MAX_NOMBRE, grupoDeArea, slugDeProyecto, validarNombre, ordenSiguiente, proyectosPorArea, mensajeDeErrorProyecto, MENSAJES_NOMBRE,
} from '@/lib/domain/proyectos';
import estilos from './Proyectos.module.css';

export default function ProyectosPanel({ frentes, esPropietario }) {
  const router = useRouter();
  const supabase = createClient();
  const [editando, setEditando] = useState(null);      // { slug, texto }
  const [nuevo, setNuevo] = useState({ nombre: '', area: 'personal' });
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const grupos = proyectosPorArea(frentes);
  const activos = frentes.filter(f => !f.archivado).length;

  async function guardarNombre() {
    setError(''); setAviso('');
    const v = validarNombre(editando.texto, frentes, editando.slug);
    if (!v.ok) return setError(MENSAJES_NOMBRE[v.error]);
    setOcupado(true);
    const { error: e } = await supabase.from('frentes').update({ nombre: v.nombre }).eq('slug', editando.slug);
    setOcupado(false);
    if (e) return setError(mensajeDeErrorProyecto(e));
    setEditando(null); setAviso('Nombre cambiado.');
    router.refresh();
  }

  async function archivar(p, archivado) {
    setError(''); setAviso('');
    setOcupado(true);
    const { error: e } = await supabase.from('frentes').update({ archivado }).eq('slug', p.slug);
    setOcupado(false);
    if (e) return setError(mensajeDeErrorProyecto(e));
    setAviso(archivado ? `«${p.nombre}» quedó archivado. Sus datos siguen guardados.` : `«${p.nombre}» está activo otra vez.`);
    router.refresh();
  }

  async function crear(ev) {
    ev.preventDefault();
    setError(''); setAviso('');
    const v = validarNombre(nuevo.nombre, frentes);
    if (!v.ok) return setError(MENSAJES_NOMBRE[v.error]);
    const slug = slugDeProyecto(nuevo.area, v.nombre, frentes.map(f => f.slug));
    if (!slug) return setError('Escribe un nombre con letras o números.');
    setOcupado(true);
    const { error: e } = await supabase.from('frentes').insert({ slug, nombre: v.nombre, grupo: grupoDeArea(nuevo.area), orden: ordenSiguiente(frentes) });
    setOcupado(false);
    if (e) return setError(mensajeDeErrorProyecto(e));
    setNuevo({ nombre: '', area: nuevo.area });
    setAviso(`Proyecto «${v.nombre}» creado.`);
    router.refresh();
  }

  return (
    <Pantalla fecha="Cuenta" titulo="Mis proyectos" resumen={`${activos} ${activos === 1 ? 'proyecto activo' : 'proyectos activos'}`}>
      {!esPropietario && <p className={`${estilos.aviso} ${estilos.t_advertencia}`} role="note">Solo la persona propietaria de la app puede cambiar los proyectos. Aquí puedes verlos.</p>}
      {aviso && <p className={`${estilos.aviso} ${estilos.t_exito}`} role="status">{aviso}</p>}
      {error && <p className={estilos.error} role="alert">{error}</p>}

      {grupos.map(g => (
        <Card as="section" key={g.area.id} className={estilos.bloque} titulo={g.area.nombre}>
          <ul className={estilos.lista}>
            {g.proyectos.map(p => (
              <li key={p.slug} className={estilos.fila}>
                {editando?.slug === p.slug ? (
                  <form className={estilos.edicion} onSubmit={e => { e.preventDefault(); guardarNombre(); }}>
                    <label className={estilos.etiqueta} htmlFor={`nombre-${p.slug}`}>Nombre del proyecto</label>
                    <input id={`nombre-${p.slug}`} className={estilos.campo} type="text" maxLength={MAX_NOMBRE} value={editando.texto} autoFocus
                      onChange={e => setEditando({ slug: p.slug, texto: e.target.value })} />
                    <div className={estilos.acciones}>
                      <button type="submit" className={`${estilos.boton} ${estilos.primario}`} disabled={ocupado}>Guardar</button>
                      <button type="button" className={estilos.boton} onClick={() => { setEditando(null); setError(''); }}>Cancelar</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className={estilos.nombreFila}>
                      <span className={p.archivado ? estilos.archivado : estilos.nombre}>{p.nombre}</span>
                      {p.archivado && <Chip tono="neutro" tamano="sm">Archivado</Chip>}
                    </div>
                    {esPropietario && (
                      <div className={estilos.acciones}>
                        <button type="button" className={estilos.boton} disabled={ocupado} onClick={() => { setError(''); setAviso(''); setEditando({ slug: p.slug, texto: p.nombre }); }} aria-label={`Renombrar ${p.nombre}`}>Renombrar</button>
                        <button type="button" className={estilos.boton} disabled={ocupado} onClick={() => archivar(p, !p.archivado)} aria-label={`${p.archivado ? 'Recuperar' : 'Archivar'} ${p.nombre}`}>{p.archivado ? 'Recuperar' : 'Archivar'}</button>
                      </div>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ))}

      {esPropietario && (
        <Card as="section" className={estilos.bloque} titulo="Nuevo proyecto" icono="plus">
          <form className={estilos.nuevo} onSubmit={crear}>
            <label className={estilos.etiqueta} htmlFor="nuevo-nombre">Nombre</label>
            <input id="nuevo-nombre" className={estilos.campo} type="text" maxLength={MAX_NOMBRE} placeholder="Ej: Mascotas" value={nuevo.nombre} onChange={e => setNuevo({ ...nuevo, nombre: e.target.value })} />
            <label className={estilos.etiqueta} htmlFor="nuevo-area">Área</label>
            <select id="nuevo-area" className={estilos.campo} value={nuevo.area} onChange={e => setNuevo({ ...nuevo, area: e.target.value })}>
              {AREAS.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
            </select>
            <p className={estilos.sub}>El área decide el color y dónde cuenta el proyecto en Home, el Panel y el mapa de frentes. No se puede cambiar después.</p>
            <button type="submit" className={`${estilos.boton} ${estilos.primario}`} disabled={ocupado}>Crear proyecto</button>
          </form>
        </Card>
      )}

      <Card as="section" className={estilos.bloque} titulo="Cómo funciona" icono="info">
        <p className={estilos.sub}>
          Cambiar el nombre no pierde nada: tus pendientes, notas, metas y gastos siguen en el mismo proyecto. Archivar solo lo oculta de las listas
          para elegir; sus datos se conservan y puedes recuperarlo. Los proyectos no se borran. Lu y Home usan los nombres nuevos automáticamente.
        </p>
      </Card>
    </Pantalla>
  );
}
