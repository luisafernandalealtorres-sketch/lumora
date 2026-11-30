'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Pantalla from '@/components/ui/Pantalla';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import Icon from '@/components/ui/Icon';
import { cuentasConEstado, mensajeGoogle, enlaceConectar } from '@/lib/domain/conexiones';
import { haceCuanto } from '@/lib/domain/agenda';
import estilos from './Conexiones.module.css';

const ESTADO = {
  conectada: { tono: 'exito', texto: 'Conectada' },
  sin_conectar: { tono: 'advertencia', texto: 'Sin conectar' },
  revocada: { tono: 'peligro', texto: 'Acceso retirado' },
  error: { tono: 'peligro', texto: 'Con error' },
};

export default function ConexionesPanel({ cuentas, fuentes, correos = [], resultado, ahoraMs }) {
  const router = useRouter();
  const supabase = createClient();
  const [confirmar, setConfirmar] = useState(null);
  const [error, setError] = useState('');
  const lista = cuentasConEstado({ cuentas, fuentes, correos });
  const conectadas = lista.filter(c => c.estado === 'conectada').length;
  const mensaje = mensajeGoogle(resultado);

  async function desconectar(c) {
    setError('');
    const { error: e } = await supabase.rpc('google_desconectar', { p_cuenta_id: c.cuentaId });
    setConfirmar(null);
    if (e) return setError('No se pudo desconectar. Intenta de nuevo.');
    router.refresh();
  }

  return (
    <Pantalla fecha="Google" titulo="Conexiones"
      resumen={lista.length ? `${conectadas} de ${lista.length} ${lista.length === 1 ? 'cuenta conectada' : 'cuentas conectadas'}` : 'Aún no hay cuentas'}
      acciones={<a className={`${estilos.boton} ${estilos.primario}`} href="/api/google/conectar"><Icon name="plus" size={18} />Conectar cuenta</a>}>
      {mensaje && <p className={`${estilos.aviso} ${estilos[`t_${mensaje.tono}`]}`} role="status">{mensaje.texto}</p>}
      {error && <p className={estilos.error} role="alert">{error}</p>}

      {lista.length === 0 && (
        <Card className={estilos.bloque}>
          <p className={estilos.vacio}>Aún no hay cuentas de Google. Conecta una para que la agenda se sincronice sola, aunque tu computador esté apagado.</p>
        </Card>
      )}

      <ul className={estilos.lista}>
        {lista.map(c => {
          const e = ESTADO[c.estado] ?? ESTADO.error;
          return (
            <li key={c.email}>
              <Card as="article" className={estilos.bloque}>
                <div className={estilos.cabeza}>
                  <h2 className={estilos.correo}>{c.email}</h2>
                  <Chip tono={e.tono} tamano="sm">{e.texto}</Chip>
                </div>
                {c.error && <p className={estilos.sub}>Último error: {c.error}</p>}
                {c.conectadaEn && <p className={estilos.sub}>Conectada {haceCuanto(c.conectadaEn, ahoraMs)}</p>}

                {c.calendarios.length > 0 && (
                  <ul className={estilos.calendarios} aria-label={`Calendarios de ${c.email}`}>
                    {c.calendarios.map(k => (
                      <li key={k.id}>
                        <span className={estilos.nombre}>{k.nombre}</span>
                        {k.frente ? <Chip frente={k.frente} tamano="sm" /> : <Chip tono="neutro" tamano="sm">Sin asignar</Chip>}
                        <span className={estilos.sub}>
                          {k.estado === 'pendiente' ? 'pendiente de conectar'
                            : k.error ? `error: ${k.error}`
                            : k.ultimaSincronizacion ? `sincronizado ${haceCuanto(k.ultimaSincronizacion, ahoraMs)}` : 'sin sincronizar'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {c.estado === 'conectada' && (
                  <div className={estilos.correo2}>
                    <span className={estilos.nombre}>Correos</span>
                    {c.correo.activo
                      ? <Chip tono="exito" tamano="sm">Activados</Chip>
                      : <Chip tono="neutro" tamano="sm">Sin activar</Chip>}
                    <span className={estilos.sub}>
                      {!c.correo.activo ? 'Lu y Home no ven tus correos de esta cuenta.'
                        : c.correo.error ? `error: ${c.correo.error}`
                        : c.correo.ultimaSincronizacion ? `sincronizado ${haceCuanto(c.correo.ultimaSincronizacion, ahoraMs)}` : 'sin sincronizar todavía'}
                    </span>
                    {!c.correo.activo && (
                      <a className={estilos.boton} href={enlaceConectar(c.email, { correo: true, agendar: c.agendar.activo, gestionar: c.gestionar.activo })}>Activar correos</a>
                    )}
                  </div>
                )}

                {c.estado === 'conectada' && (
                  <div className={estilos.correo2}>
                    <span className={estilos.nombre}>Agendar</span>
                    {c.agendar.activo
                      ? <Chip tono="exito" tamano="sm">Activado</Chip>
                      : <Chip tono="neutro" tamano="sm">Sin activar</Chip>}
                    <span className={estilos.sub}>
                      {c.agendar.activo ? 'Puedes crear eventos en los calendarios de esta cuenta desde Home y con Lu.' : 'Hoy solo se leen los eventos: no se puede crear ninguno en esta cuenta.'}
                    </span>
                    {!c.agendar.activo && (
                      <a className={estilos.boton} href={enlaceConectar(c.email, { correo: c.correo.activo, agendar: true, gestionar: c.gestionar.activo })}>Activar agendar</a>
                    )}
                  </div>
                )}

                {c.estado === 'conectada' && (
                  <div className={estilos.correo2}>
                    <span className={estilos.nombre}>Redactar y ordenar correos</span>
                    {c.gestionar.activo
                      ? <Chip tono="exito" tamano="sm">Activado</Chip>
                      : <Chip tono="neutro" tamano="sm">Sin activar</Chip>}
                    <span className={estilos.sub}>
                      {c.gestionar.activo
                        ? 'Lu puede dejarte borradores en Gmail y mover a la papelera los correos que tú marques. Nunca envía ni borra para siempre.'
                        : 'Hoy Lu solo lee tus correos. Al activarlo también podrá guardar borradores y mover a la papelera lo que apruebes (incluye la lectura de correos).'}
                    </span>
                    {!c.gestionar.activo && (
                      <a className={estilos.boton} href={enlaceConectar(c.email, { correo: c.correo.activo, agendar: c.agendar.activo, gestionar: true })}>Activar redactar y ordenar</a>
                    )}
                  </div>
                )}

                {confirmar === c.email ? (
                  <div className={estilos.confirmar} role="alertdialog" aria-label="Confirmar desconexión">
                    <p>¿Desconectar esta cuenta? Se borra el permiso guardado y los eventos que vinieron de ella. Para retirar también el acceso en Google, usa el enlace de abajo.</p>
                    <div className={estilos.acciones}>
                      <button type="button" className={`${estilos.boton} ${estilos.peligro}`} onClick={() => desconectar(c)}>Sí, desconectar</button>
                      <button type="button" className={estilos.boton} onClick={() => setConfirmar(null)}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div className={estilos.acciones}>
                    {c.estado !== 'conectada' && (
                      <a className={`${estilos.boton} ${estilos.primario}`} href={enlaceConectar(c.email, { correo: c.correo.activo, agendar: c.agendar.activo, gestionar: c.gestionar.activo })}>
                        {c.estado === 'sin_conectar' ? 'Conectar' : 'Volver a conectar'}
                      </a>
                    )}
                    {c.cuentaId && (
                      <button type="button" className={`${estilos.boton} ${estilos.peligroSuave}`} onClick={() => setConfirmar(c.email)}>Desconectar</button>
                    )}
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ul>

      <Card as="section" id="sobre-permisos" className={estilos.bloque} titulo="Qué permiso se pide" icono="info">
        <p className={estilos.sub}>
          Solo lectura de los eventos de tus calendarios, y el correo de la cuenta para identificarla. La app no crea, cambia ni borra eventos
          ni guarda invitados ni enlaces de reunión. Si activas «agendar» en una cuenta, se pide además el permiso de crear eventos en sus calendarios: la app solo crea los que tú apruebas, sin invitar a nadie, y no mueve ni borra eventos. Si activas los correos de una cuenta, se pide además la lectura de Gmail: la app guarda solo remitente, asunto
          y un fragmento de los no leídos de la bandeja de entrada de los últimos 7 días, nunca el cuerpo ni adjuntos, y no responde, archiva ni borra nada. Si activas «redactar y ordenar» en una cuenta, se pide el permiso de Gmail que permite guardar borradores y mover correos a la papelera: la app solo hace eso con lo que tú apruebas, nunca envía correos ni los borra para siempre (el permiso de Google técnicamente permitiría enviar, pero la app no tiene esa función). Los permisos se guardan cifrados.
          Puedes retirarlo en cualquier momento en{' '}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">myaccount.google.com/permissions</a>.
        </p>
        <p className={estilos.sub}>Google mostrará el aviso «no ha verificado esta app»: es esperado, la app es solo tuya. Elige «Configuración avanzada» y continúa.</p>
      </Card>
    </Pantalla>
  );
}
