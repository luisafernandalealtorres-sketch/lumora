'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { hoyBogota, CATEGORIAS } from '@/lib/format';
import { filasGastos, normalizarJornada, normalizarPlan, normalizarBiblioteca, etiquetasDe, TIPOS_BIBLIOTECA } from '@/lib/asistente/acciones';
import NuevoEvento from '@/components/home/NuevoEvento';
import estilos from './AssistantDrawer.module.css';

// Tarjetas de aprobación de Lu. Cada una muestra lo que Lu PROPONE, deja editarlo y solo guarda cuando Luisa pulsa el botón principal.
// Guardan con la sesión de Luisa (la seguridad por filas aplica). Ninguna borra nada. `onListo(mensaje)` cierra la tarjeta y avisa.
// `onDescartar()` la cierra sin guardar.

const NOMBRE_TIPO = { articulo: 'Artículo', video: 'Video', libro: 'Libro', otro: 'Otro' };

function Marco({ titulo, error, children, acciones }) {
  return (
    <div className={estilos.propuesta} role="group" aria-label={titulo}>
      <p className={estilos.rotulo}>{titulo}</p>
      {children}
      {error && <p className={estilos.error} role="alert">{error}</p>}
      <div className={estilos.acciones}>{acciones}</div>
    </div>
  );
}

// ---------------------------------------------------------------- Marcar pendientes como hechos
export function TarjetaCompletar({ propuesta, onListo, onDescartar }) {
  const [marcados, setMarcados] = useState(() => new Set(propuesta.pendientes.map(p => p.id)));
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function marcar() {
    const ids = [...marcados];
    if (!ids.length) return setError('No hay pendientes marcados.');
    setOcupado(true); setError('');
    const { error: e } = await createClient().from('pendientes').update({ hecho: true, hecho_en: new Date().toISOString() }).in('id', ids).eq('hecho', false);
    setOcupado(false);
    if (e) return setError('No pude marcarlos. No se cambió ninguno; intenta de nuevo.');
    onListo(ids.length === 1 ? 'Marqué 1 pendiente como hecho.' : `Marqué ${ids.length} pendientes como hechos.`);
  }

  return (
    <Marco titulo="¿Marco estos pendientes como hechos?" error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={marcar}>Marcar hechos</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <ul className={estilos.tareas}>
        {propuesta.pendientes.map(p => (
          <li key={p.id} className={estilos.tarea}>
            <label className={estilos.marca2}>
              <input type="checkbox" checked={marcados.has(p.id)} onChange={e => setMarcados(m => { const n = new Set(m); if (e.target.checked) n.add(p.id); else n.delete(p.id); return n; })} />
              <span>{p.texto}</span>
            </label>
          </li>
        ))}
      </ul>
    </Marco>
  );
}

// ---------------------------------------------------------------- Registrar gastos
export function TarjetaGastos({ propuesta, frentes, onListo, onDescartar }) {
  const [items, setItems] = useState(() => propuesta.gastos.map((g, k) => ({ k, incluir: true, ...g, valor_cop: String(g.valor_cop), frente: g.frente ?? '' })));
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const cambiar = (k, c) => setItems(xs => xs.map(x => (x.k === k ? { ...x, ...c } : x)));

  async function guardar() {
    const r = filasGastos(items.filter(x => x.incluir).map(x => ({ fecha: x.fecha, lugar: x.lugar, categoria: x.categoria, valor_cop: x.valor_cop, frente: x.frente })), frentes.map(f => f.slug));
    if (r.error) return setError(r.error === 'frente' ? 'Elige el frente de cada gasto marcado.' : r.error === 'vacio' ? 'No hay gastos marcados.' : 'Revisa el lugar y el valor de cada gasto.');
    setOcupado(true); setError('');
    const { error: e } = await createClient().from('gastos').insert(r.filas);
    setOcupado(false);
    if (e) return setError('No pude guardar los gastos. No se guardó ninguno; intenta de nuevo.');
    onListo(r.filas.length === 1 ? 'Registré 1 gasto.' : `Registré ${r.filas.length} gastos.`);
  }

  return (
    <Marco titulo="Gastos que encontré: revisa y registra" error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={guardar}>Registrar marcados</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <ul className={estilos.tareas}>
        {items.map(x => (
          <li key={x.k} className={estilos.tarea}>
            <label className={estilos.marca2}><input type="checkbox" checked={x.incluir} onChange={e => cambiar(x.k, { incluir: e.target.checked })} /><span>Registrar</span></label>
            <input className={estilos.campoMini} type="text" maxLength={80} value={x.lugar} aria-label="Lugar" onChange={e => cambiar(x.k, { lugar: e.target.value })} />
            <div className={estilos.fila}>
              <input className={estilos.campoMini} type="text" inputMode="numeric" value={x.valor_cop} aria-label="Valor en pesos" onChange={e => cambiar(x.k, { valor_cop: e.target.value })} />
              <input className={estilos.campoMini} type="date" value={x.fecha} aria-label="Fecha" onChange={e => cambiar(x.k, { fecha: e.target.value })} />
            </div>
            <div className={estilos.fila}>
              <select className={estilos.campoMini} value={x.categoria} aria-label="Categoría" onChange={e => cambiar(x.k, { categoria: e.target.value })}>{CATEGORIAS.map(c => <option key={c}>{c}</option>)}</select>
              <select className={estilos.campoMini} value={x.frente} aria-label="Frente" onChange={e => cambiar(x.k, { frente: e.target.value })}>
                <option value="">Elige frente…</option>
                {frentes.map(f => <option key={f.slug} value={f.slug}>{f.nombre}</option>)}
              </select>
            </div>
          </li>
        ))}
      </ul>
      {propuesta.descartados > 0 && <p className={estilos.aviso}>{propuesta.descartados} no se pudo{propuesta.descartados === 1 ? '' : 'ieron'} leer (faltaba el lugar o el valor).</p>}
    </Marco>
  );
}

// ---------------------------------------------------------------- Guardar la jornada
export function TarjetaJornada({ propuesta, onListo, onDescartar }) {
  const j = propuesta.jornada;
  const [f, setF] = useState({ fecha: j.fecha, relato: j.relato, b1: j.salio_bien[0] ?? '', b2: j.salio_bien[1] ?? '', b3: j.salio_bien[2] ?? '', no_salio: j.no_salio ?? '', mejora_manana: j.mejora_manana ?? '' });
  const [error, setError] = useState('');
  const [reemplazo, setReemplazo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const editar = c => { setF(x => ({ ...x, ...c })); setReemplazo(false); };

  async function guardar() {
    const hoy = hoyBogota();
    const n = normalizarJornada({ fecha: f.fecha, relato: f.relato, salio_bien: [f.b1, f.b2, f.b3], no_salio: f.no_salio, mejora_manana: f.mejora_manana }, { hoy, desde: '2000-01-01' });
    if (!n) return setError('Cuéntame brevemente cómo te fue.');
    setOcupado(true); setError('');
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { data: existe } = await supabase.from('jornadas').select('id').eq('fecha', n.fecha).maybeSingle();
    if (existe && !reemplazo) { setOcupado(false); setReemplazo(true); return; }
    const { error: e } = await supabase.from('jornadas').upsert({ user_id: user?.id, fecha: n.fecha, relato: n.relato, salio_bien: n.salio_bien, no_salio: n.no_salio, mejora_manana: n.mejora_manana }, { onConflict: 'user_id,fecha' });
    setOcupado(false);
    if (e) return setError('No pude guardar la jornada. Intenta de nuevo.');
    onListo('Guardé tu jornada.');
  }

  return (
    <Marco titulo="¿Guardo tu jornada?" error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={guardar}>{reemplazo ? 'Sí, reemplazar' : 'Guardar jornada'}</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      {reemplazo && <p className={estilos.aviso} role="alert">Ya tienes una jornada de ese día. Si sigues, se reemplaza.</p>}
      <div className={estilos.tarea}>
        <input className={estilos.campoMini} type="date" value={f.fecha} aria-label="Fecha" onChange={e => editar({ fecha: e.target.value })} />
        <textarea className={estilos.campoMini} rows={4} value={f.relato} aria-label="Cómo te fue" onChange={e => editar({ relato: e.target.value })} />
        {['b1', 'b2', 'b3'].map((k, i) => <input key={k} className={estilos.campoMini} type="text" value={f[k]} placeholder={`Salió bien ${i + 1}`} aria-label={`Cosa ${i + 1} que salió bien`} onChange={e => editar({ [k]: e.target.value })} />)}
        <input className={estilos.campoMini} type="text" value={f.no_salio} placeholder="Lo que no salió y por qué" aria-label="Lo que no salió" onChange={e => editar({ no_salio: e.target.value })} />
        <input className={estilos.campoMini} type="text" value={f.mejora_manana} placeholder="Una mejora para mañana" aria-label="Mejora para mañana" onChange={e => editar({ mejora_manana: e.target.value })} />
      </div>
    </Marco>
  );
}

// ---------------------------------------------------------------- Guardar el plan de la semana
export function TarjetaPlan({ propuesta, onListo, onDescartar }) {
  const [texto, setTexto] = useState(propuesta.texto);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function guardar() {
    const plan = normalizarPlan(texto);
    if (!plan) return setError('El plan necesita algo de texto.');
    setOcupado(true); setError('');
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { error: e } = await supabase.from('jornadas').upsert({ user_id: user?.id, fecha: hoyBogota(), plan_semana: plan }, { onConflict: 'user_id,fecha' });
    setOcupado(false);
    if (e) return setError('No pude guardar el plan. Intenta de nuevo.');
    onListo('Guardé tu plan de la semana en Jornada.');
  }

  return (
    <Marco titulo="¿Guardo este plan de la semana?" error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={guardar}>Guardar plan</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <textarea className={estilos.campoMini} rows={8} maxLength={3000} value={texto} aria-label="Plan de la semana" onChange={e => setTexto(e.target.value)} />
    </Marco>
  );
}

// ---------------------------------------------------------------- Guardar en la Biblioteca
export function TarjetaBiblioteca({ propuesta, onListo, onDescartar }) {
  const it = propuesta.item;
  const [f, setF] = useState({ titulo: it.titulo, fuente: it.fuente ?? '', tipo: it.tipo, resumen: it.resumen ?? '', etiquetas: it.etiquetas.join(', ') });
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function guardar() {
    const n = normalizarBiblioteca({ ...f, etiquetas: etiquetasDe(f.etiquetas) });
    if (!n) return setError('Ponle un título.');
    setOcupado(true); setError('');
    const { error: e } = await createClient().from('biblioteca').insert({ titulo: n.titulo, fuente: n.fuente, tipo: n.tipo, resumen: n.resumen, etiquetas: n.etiquetas });
    setOcupado(false);
    if (e) return setError('No pude guardarlo. Intenta de nuevo.');
    onListo('Lo guardé en tu Biblioteca.');
  }

  return (
    <Marco titulo="¿Lo guardo en tu Biblioteca?" error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={guardar}>Guardar en Biblioteca</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <div className={estilos.tarea}>
        <input className={estilos.campoMini} type="text" maxLength={200} value={f.titulo} aria-label="Título" onChange={e => setF({ ...f, titulo: e.target.value })} />
        <input className={estilos.campoMini} type="text" maxLength={300} value={f.fuente} placeholder="Fuente (opcional)" aria-label="Fuente" onChange={e => setF({ ...f, fuente: e.target.value })} />
        <select className={estilos.campoMini} value={f.tipo} aria-label="Tipo" onChange={e => setF({ ...f, tipo: e.target.value })}>{TIPOS_BIBLIOTECA.map(t => <option key={t} value={t}>{NOMBRE_TIPO[t]}</option>)}</select>
        <textarea className={estilos.campoMini} rows={5} maxLength={1200} value={f.resumen} aria-label="Resumen" onChange={e => setF({ ...f, resumen: e.target.value })} />
        <input className={estilos.campoMini} type="text" value={f.etiquetas} placeholder="Etiquetas separadas por coma" aria-label="Etiquetas" onChange={e => setF({ ...f, etiquetas: e.target.value })} />
      </div>
    </Marco>
  );
}

// ---------------------------------------------------------------- Agendar un evento
// Reutiliza el formulario de Home: Lu lo deja relleno; Luisa elige el calendario, ajusta y pulsa «Crear evento». Avisa si se cruza con algo.
export function TarjetaEvento({ propuesta, calendarios, agenda, onListo, onDescartar }) {
  const e = propuesta.evento;
  return (
    <Marco titulo="¿Agendo este evento?" acciones={null}>
      {propuesta.choques?.length > 0 && <p className={estilos.aviso}>Lu vio que se cruza con: {propuesta.choques.map(c => c.titulo).join(', ')}.</p>}
      <NuevoEvento calendarios={calendarios} agenda={agenda} inicial={{ ...e, frente: propuesta.frente }} onCerrar={onDescartar} onCreado={m => onListo(m)} />
    </Marco>
  );
}
