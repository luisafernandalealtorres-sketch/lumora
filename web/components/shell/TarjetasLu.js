'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { hoyBogota, CATEGORIAS } from '@/lib/format';
import { filasGastos, filasIngresos, normalizarJornada, normalizarPlan, normalizarBiblioteca, normalizarNota, normalizarMeta, normalizarRegistro, normalizarAvance, etiquetasDe, TIPOS_BIBLIOTECA } from '@/lib/asistente/acciones';
import { validarBorrador } from '@/lib/domain/gestionCorreo';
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

// ---------------------------------------------------------------- Guardar una nota en el Cerebro
export function TarjetaNota({ propuesta, frentes, onListo, onDescartar }) {
  const n = propuesta.nota;
  const [f, setF] = useState({ titulo: n.titulo, contenido: n.contenido ?? '', etiquetas: n.etiquetas.join(', '), frente: n.frente ?? '' });
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function guardar() {
    const v = normalizarNota({ ...f, etiquetas: etiquetasDe(f.etiquetas) }, { frentesValidos: frentes.map(x => x.slug) });
    if (!v) return setError('Ponle un título a la nota.');
    if (!v.frente) return setError('Elige el frente de la nota.');
    setOcupado(true); setError('');
    const { error: e } = await createClient().from('notas').insert({ titulo: v.titulo, contenido: v.contenido, etiquetas: v.etiquetas, frente: v.frente, actualizado_en: new Date().toISOString() });
    setOcupado(false);
    if (e) return setError('No pude guardar la nota. Intenta de nuevo.');
    onListo('Guardé la nota en tu Cerebro.');
  }

  return (
    <Marco titulo="¿Guardo esta nota?" error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={guardar}>Guardar nota</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <div className={estilos.tarea}>
        <input className={estilos.campoMini} type="text" maxLength={120} value={f.titulo} aria-label="Título" onChange={e => setF({ ...f, titulo: e.target.value })} />
        <textarea className={estilos.campoMini} rows={5} maxLength={4000} value={f.contenido} aria-label="Contenido" onChange={e => setF({ ...f, contenido: e.target.value })} />
        <input className={estilos.campoMini} type="text" value={f.etiquetas} placeholder="Etiquetas separadas por coma" aria-label="Etiquetas" onChange={e => setF({ ...f, etiquetas: e.target.value })} />
        <select className={estilos.campoMini} value={f.frente} aria-label="Frente" onChange={e => setF({ ...f, frente: e.target.value })}>
          <option value="">Elige frente…</option>
          {frentes.map(x => <option key={x.slug} value={x.slug}>{x.nombre}</option>)}
        </select>
      </div>
    </Marco>
  );
}

// ---------------------------------------------------------------- Registrar ingresos
export function TarjetaIngresos({ propuesta, frentes, onListo, onDescartar }) {
  const [items, setItems] = useState(() => propuesta.ingresos.map((g, k) => ({ k, incluir: true, ...g, valor_cop: String(g.valor_cop), frente: g.frente ?? '' })));
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const cambiar = (k, c) => setItems(xs => xs.map(x => (x.k === k ? { ...x, ...c } : x)));

  async function guardar() {
    const r = filasIngresos(items.filter(x => x.incluir).map(x => ({ fecha: x.fecha, fuente: x.fuente, valor_cop: x.valor_cop, frente: x.frente })), frentes.map(f => f.slug));
    if (r.error) return setError(r.error === 'frente' ? 'Elige el frente de cada ingreso marcado.' : r.error === 'vacio' ? 'No hay ingresos marcados.' : 'Revisa la fuente y el valor de cada ingreso.');
    setOcupado(true); setError('');
    const { error: e } = await createClient().from('ingresos').insert(r.filas);
    setOcupado(false);
    if (e) return setError('No pude guardar los ingresos. No se guardó ninguno; intenta de nuevo.');
    onListo(r.filas.length === 1 ? 'Registré 1 ingreso.' : `Registré ${r.filas.length} ingresos.`);
  }

  return (
    <Marco titulo="Ingresos que encontré: revisa y registra" error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={guardar}>Registrar marcados</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <ul className={estilos.tareas}>
        {items.map(x => (
          <li key={x.k} className={estilos.tarea}>
            <label className={estilos.marca2}><input type="checkbox" checked={x.incluir} onChange={e => cambiar(x.k, { incluir: e.target.checked })} /><span>Registrar</span></label>
            <input className={estilos.campoMini} type="text" maxLength={80} value={x.fuente} aria-label="Fuente del ingreso" onChange={e => cambiar(x.k, { fuente: e.target.value })} />
            <div className={estilos.fila}>
              <input className={estilos.campoMini} type="text" inputMode="numeric" value={x.valor_cop} aria-label="Valor en pesos" onChange={e => cambiar(x.k, { valor_cop: e.target.value })} />
              <input className={estilos.campoMini} type="date" value={x.fecha} aria-label="Fecha" onChange={e => cambiar(x.k, { fecha: e.target.value })} />
            </div>
            <select className={estilos.campoMini} value={x.frente} aria-label="Frente" onChange={e => cambiar(x.k, { frente: e.target.value })}>
              <option value="">Elige frente…</option>
              {frentes.map(f => <option key={f.slug} value={f.slug}>{f.nombre}</option>)}
            </select>
          </li>
        ))}
      </ul>
      {propuesta.descartados > 0 && <p className={estilos.aviso}>{propuesta.descartados} no se pudo{propuesta.descartados === 1 ? '' : 'ieron'} leer (faltaba la fuente o el valor).</p>}
    </Marco>
  );
}

// ---------------------------------------------------------------- Crear una meta con sus hitos
export function TarjetaMeta({ propuesta, frentes, onListo, onDescartar }) {
  const m = propuesta.meta;
  const [f, setF] = useState({ titulo: m.titulo, descripcion: m.descripcion ?? '', frente: m.frente ?? '', fecha_meta: m.fecha_meta ?? '', hitos: m.hitos.join('\n') });
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function guardar() {
    const v = normalizarMeta({ ...f, hitos: f.hitos.split('\n') }, { frentesValidos: frentes.map(x => x.slug), hoy: hoyBogota() });
    if (!v) return setError('Ponle un título a la meta (mínimo 3 letras).');
    if (!v.frente) return setError('Elige el frente de la meta.');
    setOcupado(true); setError('');
    const supabase = createClient();
    const { data, error: e } = await supabase.from('metas').insert({ titulo: v.titulo, descripcion: v.descripcion, frente: v.frente, fecha_meta: v.fecha_meta }).select('id').single();
    if (e || !data) { setOcupado(false); return setError('No pude crear la meta. Intenta de nuevo.'); }
    if (v.hitos.length) {
      const { error: eh } = await supabase.from('hitos').insert(v.hitos.map(titulo => ({ meta_id: data.id, titulo })));
      if (eh) { setOcupado(false); return onListo('Creé la meta, pero no pude guardar sus hitos: agrégalos desde Metas.'); }
    }
    setOcupado(false);
    onListo(v.hitos.length ? `Creé la meta con ${v.hitos.length} ${v.hitos.length === 1 ? 'hito' : 'hitos'}.` : 'Creé la meta.');
  }

  return (
    <Marco titulo="¿Creo esta meta?" error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={guardar}>Crear meta</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <div className={estilos.tarea}>
        <input className={estilos.campoMini} type="text" maxLength={120} value={f.titulo} aria-label="Título de la meta" onChange={e => setF({ ...f, titulo: e.target.value })} />
        <textarea className={estilos.campoMini} rows={2} maxLength={600} value={f.descripcion} placeholder="Detalle (opcional)" aria-label="Detalle" onChange={e => setF({ ...f, descripcion: e.target.value })} />
        <div className={estilos.fila}>
          <select className={estilos.campoMini} value={f.frente} aria-label="Frente" onChange={e => setF({ ...f, frente: e.target.value })}>
            <option value="">Elige frente…</option>
            {frentes.map(x => <option key={x.slug} value={x.slug}>{x.nombre}</option>)}
          </select>
          <input className={estilos.campoMini} type="date" value={f.fecha_meta} aria-label="Fecha de la meta" onChange={e => setF({ ...f, fecha_meta: e.target.value })} />
        </div>
        <textarea className={estilos.campoMini} rows={4} value={f.hitos} placeholder="Hitos, uno por línea (opcional)" aria-label="Hitos, uno por línea" onChange={e => setF({ ...f, hitos: e.target.value })} />
      </div>
    </Marco>
  );
}

// ---------------------------------------------------------------- Hábito, medida, pago fijo, deuda o presupuesto
const TITULO_REGISTRO = { habito: '¿Creo este hábito?', medida: '¿Anoto esta medida?', recurrente: '¿Creo este pago fijo?', deuda: '¿Registro esta deuda?', presupuesto: '¿Guardo este presupuesto?' };
const BOTON_REGISTRO = { habito: 'Crear hábito', medida: 'Anotar medida', recurrente: 'Crear pago fijo', deuda: 'Registrar deuda', presupuesto: 'Guardar presupuesto' };
const LISTO_REGISTRO = { habito: 'Creé el hábito.', medida: 'Anoté la medida.', recurrente: 'Creé el pago fijo.', deuda: 'Registré la deuda.', presupuesto: 'Guardé el presupuesto.' };

export function TarjetaRegistro({ propuesta, frentes, onListo, onDescartar }) {
  const r = propuesta.registro;
  const [f, setF] = useState({ ...r, valor: String(r.valor ?? ''), saldo: String(r.saldo ?? ''), cuota: String(r.cuota ?? ''), unidad: r.unidad ?? '', frente: r.frente ?? '', fecha: r.fecha ?? '', veces_semana: String(r.veces_semana ?? ''), dia_mes: String(r.dia_mes ?? '') });
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const campo = (k, extra = {}) => ({ className: estilos.campoMini, value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }), ...extra });

  async function guardar() {
    const v = normalizarRegistro({ ...f, clase: r.clase }, { frentesValidos: frentes.map(x => x.slug), hoy: hoyBogota() });
    if (!v) return setError('Revisa los datos: el nombre y el valor son obligatorios' + (r.clase === 'presupuesto' ? ' y la categoría debe ser una de la lista.' : r.clase === 'recurrente' ? ', y el día debe estar entre 1 y 31.' : '.'));
    if (v.clase === 'recurrente' && !v.frente) return setError('Elige el frente del pago.');
    setOcupado(true); setError('');
    const supabase = createClient();
    let q;
    if (v.clase === 'habito') q = supabase.from('habitos').insert({ nombre: v.nombre, tipo: v.modalidad, unidad: v.unidad, objetivo_dia: v.objetivo_dia, veces_semana: v.veces_semana });
    else if (v.clase === 'medida') q = supabase.from('medidas').insert({ fecha: v.fecha, tipo: v.nombre, unidad: v.unidad, valor: v.valor });
    else if (v.clase === 'recurrente') q = supabase.from('recurrentes').insert({ nombre: v.nombre, valor_cop: v.valor, dia_mes: v.dia_mes, categoria: v.categoria, frente: v.frente });
    else if (v.clase === 'deuda') q = supabase.from('deudas').insert({ nombre: v.nombre, tipo: v.sentido, monto_total: v.valor, saldo: v.saldo, cuota_cop: v.cuota });
    else {
      const { data: { user } } = await supabase.auth.getUser();
      q = supabase.from('presupuestos').upsert({ user_id: user?.id, categoria: v.nombre, monto_cop: v.valor }, { onConflict: 'user_id,categoria' });
    }
    const { error: e } = await q;
    setOcupado(false);
    if (e) return setError('No pude guardarlo. Intenta de nuevo.');
    onListo(LISTO_REGISTRO[v.clase]);
  }

  return (
    <Marco titulo={TITULO_REGISTRO[r.clase]} error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={guardar}>{BOTON_REGISTRO[r.clase]}</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <div className={estilos.tarea}>
        {r.clase === 'presupuesto'
          ? <select {...campo('nombre', { 'aria-label': 'Categoría' })}>{CATEGORIAS.map(c => <option key={c}>{c}</option>)}</select>
          : <input type="text" maxLength={80} {...campo('nombre', { 'aria-label': r.clase === 'medida' ? 'Qué se mide' : 'Nombre' })} />}
        {r.clase === 'habito' && (
          <div className={estilos.fila}>
            <select {...campo('modalidad', { 'aria-label': 'Tipo de hábito' })}><option value="check">Sí o no</option><option value="cantidad">Cantidad</option></select>
            {f.modalidad === 'cantidad' && <input type="text" inputMode="decimal" {...campo('valor', { 'aria-label': 'Objetivo por día', placeholder: 'Objetivo por día' })} />}
            {f.modalidad === 'cantidad' && <input type="text" maxLength={20} {...campo('unidad', { 'aria-label': 'Unidad', placeholder: 'Unidad' })} />}
            <input type="text" inputMode="numeric" {...campo('veces_semana', { 'aria-label': 'Veces por semana', placeholder: 'Veces por semana' })} />
          </div>
        )}
        {r.clase === 'medida' && (
          <div className={estilos.fila}>
            <input type="text" inputMode="decimal" {...campo('valor', { 'aria-label': 'Valor' })} />
            <input type="text" maxLength={20} {...campo('unidad', { 'aria-label': 'Unidad', placeholder: 'Unidad' })} />
            <input type="date" {...campo('fecha', { 'aria-label': 'Fecha' })} />
          </div>
        )}
        {r.clase === 'recurrente' && (<>
          <div className={estilos.fila}>
            <input type="text" inputMode="numeric" {...campo('valor', { 'aria-label': 'Valor mensual en pesos' })} />
            <input type="text" inputMode="numeric" {...campo('dia_mes', { 'aria-label': 'Día del mes', placeholder: 'Día del mes' })} />
          </div>
          <div className={estilos.fila}>
            <select {...campo('categoria', { 'aria-label': 'Categoría' })}>{CATEGORIAS.map(c => <option key={c}>{c}</option>)}</select>
            <select {...campo('frente', { 'aria-label': 'Frente' })}><option value="">Elige frente…</option>{frentes.map(x => <option key={x.slug} value={x.slug}>{x.nombre}</option>)}</select>
          </div>
        </>)}
        {r.clase === 'deuda' && (<>
          <select {...campo('sentido', { 'aria-label': 'Sentido de la deuda' })}><option value="debo">Yo debo</option><option value="me_deben">Me deben</option></select>
          <div className={estilos.fila}>
            <input type="text" inputMode="numeric" {...campo('valor', { 'aria-label': 'Monto total en pesos', placeholder: 'Total' })} />
            <input type="text" inputMode="numeric" {...campo('saldo', { 'aria-label': 'Saldo pendiente en pesos', placeholder: 'Saldo' })} />
            <input type="text" inputMode="numeric" {...campo('cuota', { 'aria-label': 'Cuota mensual en pesos', placeholder: 'Cuota' })} />
          </div>
        </>)}
        {r.clase === 'presupuesto' && <input type="text" inputMode="numeric" {...campo('valor', { 'aria-label': 'Monto mensual en pesos' })} />}
      </div>
    </Marco>
  );
}

// ---------------------------------------------------------------- Avance de un hábito
export function TarjetaAvance({ propuesta, onListo, onDescartar }) {
  const a = propuesta.avance;
  const [valor, setValor] = useState(String(a.valor));
  const [fecha, setFecha] = useState(a.fecha);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function guardar() {
    const v = normalizarAvance({ valor, fecha }, { habito: { id: a.habito_id, nombre: a.nombre, tipo: a.tipo, unidad: a.unidad }, hoy: hoyBogota(), desde: '2000-01-01' });
    if (!v) return setError('Pon un valor mayor que 0.');
    setOcupado(true); setError('');
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { error: e } = await supabase.from('habito_registros').upsert({ user_id: user?.id, habito_id: v.habito_id, fecha: v.fecha, valor: v.valor }, { onConflict: 'habito_id,fecha' });
    setOcupado(false);
    if (e) return setError('No pude guardarlo. Intenta de nuevo.');
    onListo(`Anoté tu avance en «${a.nombre}».`);
  }

  return (
    <Marco titulo={`¿Anoto tu avance en «${a.nombre}»?`} error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={guardar}>Anotar avance</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <div className={estilos.fila}>
        {a.tipo === 'cantidad'
          ? <input className={estilos.campoMini} type="text" inputMode="decimal" value={valor} aria-label={`Cantidad${a.unidad ? ` en ${a.unidad}` : ''}`} onChange={e => setValor(e.target.value)} />
          : <span className={estilos.aviso}>Hábito de sí o no: queda como hecho.</span>}
        <input className={estilos.campoMini} type="date" value={fecha} aria-label="Fecha" onChange={e => setFecha(e.target.value)} />
      </div>
    </Marco>
  );
}

// ---------------------------------------------------------------- Correos: borrador y papelera
// Las dos llaman a la función `gestionar-correo` con la sesión de Luisa. La función solo crea borradores (nunca envía) y mueve a la papelera (recuperable).
const MENSAJES_CORREO = { sin_permiso_gestionar: 'Esa cuenta no tiene activado «Redactar y ordenar correos». Actívalo en Conexiones.', para: 'Revisa los destinatarios (hasta 5, con correo válido).', asunto: 'Ponle un asunto.', cuerpo: 'Escribe el mensaje.', cuenta: 'Elige la cuenta de Gmail.' };
const errorDeCorreo = (e, por) => MENSAJES_CORREO[e?.context?.status === 403 ? 'sin_permiso_gestionar' : ''] ?? por;

export function TarjetaBorrador({ propuesta, cuentas, onListo, onDescartar }) {
  const b = propuesta.borrador;
  const [f, setF] = useState({ para: b.para.join(', '), asunto: b.asunto, cuerpo: b.cuerpo, cuenta_id: cuentas[0]?.id ?? '' });
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function guardar() {
    const v = validarBorrador(f);
    if (!v.ok) return setError(MENSAJES_CORREO[v.error]);
    if (!f.cuenta_id) return setError(MENSAJES_CORREO.cuenta);
    setOcupado(true); setError('');
    const { data, error: e } = await createClient().functions.invoke('gestionar-correo', { body: { accion: 'borrador', cuenta_id: f.cuenta_id, ...v.borrador } });
    setOcupado(false);
    if (e || !data?.ok) return setError(errorDeCorreo(e, 'No pude guardar el borrador. Intenta de nuevo.'));
    onListo('Dejé el borrador en tu Gmail (carpeta Borradores). No se envió nada.');
  }

  return (
    <Marco titulo="¿Dejo este borrador en tu Gmail?" error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={guardar}>Guardar borrador</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <div className={estilos.tarea}>
        {cuentas.length > 1 && (
          <select className={estilos.campoMini} value={f.cuenta_id} aria-label="Cuenta de Gmail" onChange={e => setF({ ...f, cuenta_id: e.target.value })}>
            {cuentas.map(c => <option key={c.id} value={c.id}>{c.email}</option>)}
          </select>
        )}
        <input className={estilos.campoMini} type="text" value={f.para} aria-label="Para" placeholder="Para (hasta 5 correos, separados por coma)" onChange={e => setF({ ...f, para: e.target.value })} />
        <input className={estilos.campoMini} type="text" maxLength={200} value={f.asunto} aria-label="Asunto" onChange={e => setF({ ...f, asunto: e.target.value })} />
        <textarea className={estilos.campoMini} rows={8} maxLength={20000} value={f.cuerpo} aria-label="Mensaje" onChange={e => setF({ ...f, cuerpo: e.target.value })} />
        <p className={estilos.aviso}>Queda como borrador: tú lo revisas y lo envías desde Gmail.</p>
      </div>
    </Marco>
  );
}

export function TarjetaPapelera({ propuesta, onListo, onDescartar }) {
  const [marcados, setMarcados] = useState(() => new Set(propuesta.correos.map(c => c.id)));
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function mover() {
    const ids = [...marcados];
    if (!ids.length) return setError('No hay correos marcados.');
    setOcupado(true); setError('');
    const { data, error: e } = await createClient().functions.invoke('gestionar-correo', { body: { accion: 'papelera', ids } });
    setOcupado(false);
    if (e || !data?.ok) return setError(errorDeCorreo(e, 'No pude moverlos a la papelera. No se movió ninguno; intenta de nuevo.'));
    onListo(data.fallaron ? `Moví ${data.movidos} a la papelera; ${data.fallaron} no se pudieron mover.` : data.movidos === 1 ? 'Moví 1 correo a la papelera.' : `Moví ${data.movidos} correos a la papelera.`);
  }

  return (
    <Marco titulo="¿Muevo estos correos a la papelera?" error={error} acciones={<>
      <button type="button" className={estilos.primario} disabled={ocupado} onClick={mover}>Mover a la papelera</button>
      <button type="button" className={estilos.secundario} onClick={onDescartar}>Descartar</button>
    </>}>
      <ul className={estilos.tareas}>
        {propuesta.correos.map(c => (
          <li key={c.id} className={estilos.tarea}>
            <label className={estilos.marca2}>
              <input type="checkbox" checked={marcados.has(c.id)} onChange={e => setMarcados(m => { const n = new Set(m); if (e.target.checked) n.add(c.id); else n.delete(c.id); return n; })} />
              <span><b>{c.de}</b> · {c.asunto}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className={estilos.aviso}>Se pueden recuperar desde la papelera de Gmail durante 30 días.</p>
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
