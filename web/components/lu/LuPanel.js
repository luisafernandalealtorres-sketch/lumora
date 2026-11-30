'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Pantalla from '@/components/ui/Pantalla';
import Card from '@/components/ui/Card';
import ProgressBar from '@/components/ui/ProgressBar';
import { OPCIONES_ENTER, PREFS_LU_INICIALES, leerPrefsLu, guardarPrefsLu, resumenUso } from '@/lib/domain/prefsLu';
import estilos from './Lu.module.css';

const MAX_RECUERDOS = 50;

export default function LuPanel({ recuerdos, gastadoUsd, topeUsd, excluidos }) {
  const router = useRouter();
  const [nuevo, setNuevo] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [prefs, setPrefs] = useState(PREFS_LU_INICIALES);
  const uso = resumenUso(gastadoUsd, topeUsd);

  useEffect(() => { setPrefs(leerPrefsLu(window.localStorage)); }, []);

  function cambiarPrefs(cambio) {
    const p = { ...prefs, ...cambio };
    setPrefs(p);
    if (!guardarPrefsLu(window.localStorage, p)) setError('No pude guardar tus preferencias en este navegador.'); else setError('');
  }

  async function agregar(e) {
    e.preventDefault();
    setError(''); setAviso('');
    const texto = nuevo.replace(/\s+/g, ' ').trim();
    if (texto.length < 5 || texto.length > 300) return setError('El recuerdo debe tener entre 5 y 300 caracteres.');
    setOcupado(true);
    const { error: er } = await createClient().from('asistente_memoria').insert({ texto });
    setOcupado(false);
    if (er) return setError(/memoria_llena/.test(er.message ?? '') ? `Ya tienes ${MAX_RECUERDOS} recuerdos. Olvida alguno para guardar otro.` : 'No pude guardar el recuerdo.');
    setNuevo(''); setAviso('Recuerdo guardado.');
    router.refresh();
  }

  async function olvidar(id) {
    setError(''); setAviso('');
    const { error: er } = await createClient().from('asistente_memoria').delete().eq('id', id);
    if (er) return setError('No pude borrar el recuerdo.');
    setAviso('Lo olvidé.');
    router.refresh();
  }

  return (
    <Pantalla fecha="Cuenta" titulo="Lu" resumen={`${recuerdos.length} ${recuerdos.length === 1 ? 'recuerdo' : 'recuerdos'}`}>
      {aviso && <p className={estilos.aviso} role="status">{aviso}</p>}
      {error && <p className={estilos.error} role="alert">{error}</p>}

      <Card as="section" className={estilos.bloque} titulo="Lo que recuerda" icono="sparkles">
        <p className={estilos.sub}>Lu solo guarda lo que tú apruebas o escribes aquí. Puede tener hasta {MAX_RECUERDOS}.</p>
        {recuerdos.length ? (
          <ul className={estilos.lista}>
            {recuerdos.map(r => (
              <li key={r.id} className={estilos.fila}>
                <p className={estilos.texto}>{r.texto}</p>
                <button type="button" className={estilos.boton} onClick={() => olvidar(r.id)} aria-label={`Olvidar: ${r.texto}`}>Olvidar</button>
              </li>
            ))}
          </ul>
        ) : <p className={estilos.sub}>Aún no he guardado nada.</p>}
        <form className={estilos.nuevo} onSubmit={agregar}>
          <label className={estilos.etiqueta} htmlFor="lu-nuevo">Agregar un recuerdo</label>
          <input id="lu-nuevo" className={estilos.campo} type="text" maxLength={300} value={nuevo} onChange={e => setNuevo(e.target.value)} placeholder="Por ejemplo: prefiero que me hables de tú" />
          <button type="submit" className={`${estilos.boton} ${estilos.primario}`} disabled={ocupado || !nuevo.trim()}>Guardar recuerdo</button>
        </form>
      </Card>

      <Card as="section" className={estilos.bloque} titulo="Uso del mes" icono="chart">
        {uso ? (
          <>
            <ProgressBar valor={uso.fraccion} etiqueta="Uso de Lu este mes" tono={uso.porcentaje >= 80 ? 'advertencia' : 'primario'} mostrarValor />
            <p className={estilos.sub}>{uso.texto}. Al llegar al tope, Lu deja de responder hasta el mes siguiente.</p>
          </>
        ) : <p className={estilos.sub}>No pude leer cuánto has gastado este mes, así que no muestro una cifra.</p>}
      </Card>

      <Card as="section" className={estilos.bloque} titulo="Cómo se comporta el chat" icono="sliders">
        <p className={estilos.sub}>Estas opciones se guardan solo en este dispositivo.</p>
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend className={estilos.etiqueta}>Tecla Enter</legend>
          {OPCIONES_ENTER.map(o => (
            <label key={o.id} className={estilos.opcion}>
              <input type="radio" name="lu-enter" checked={prefs.enter === o.id} onChange={() => cambiarPrefs({ enter: o.id })} />
              <span><span className={estilos.opcionNombre}>{o.nombre}</span><span className={estilos.opcionDetalle}>{o.detalle}</span></span>
            </label>
          ))}
        </fieldset>
        <label className={estilos.opcion}>
          <input type="checkbox" checked={prefs.sugerencias} onChange={e => cambiarPrefs({ sugerencias: e.target.checked })} />
          <span><span className={estilos.opcionNombre}>Mostrar sugerencias al abrir el chat</span><span className={estilos.opcionDetalle}>Las frases cortas que puedes tocar para empezar.</span></span>
        </label>
      </Card>

      <Card as="section" className={estilos.bloque} titulo="Lo que Lu no ve" icono="info">
        {excluidos.length ? (
          <>
            <ul className={estilos.lista}>{excluidos.map(n => <li key={n} className={estilos.fila}><span className={estilos.texto}>{n}</span></li>)}</ul>
            <p className={estilos.sub}>Lu no lee ni propone nada de estos frentes. Se cambia en la configuración del servidor, no desde aquí, por seguridad.</p>
          </>
        ) : <p className={estilos.sub}>Lu puede ver todos tus frentes.</p>}
      </Card>
    </Pantalla>
  );
}
