// Política de privacidad pública de «Cerebro de Lu». Es una página de servidor, sin datos del usuario ni sesión.
// No incluye correos ni nombres: el contacto sale de CONTACTO_PRIVACIDAD (variable de entorno) y, si falta,
// remite al correo de asistencia que Google muestra en la pantalla de permisos.

export const metadata = { title: 'Política de privacidad · Cerebro de Lu' };

const ESTILO = { maxWidth: 720, margin: '0 auto', padding: '32px 16px 64px', lineHeight: 1.6 };

export default function Privacidad() {
  const contacto = process.env.CONTACTO_PRIVACIDAD;
  return (
    <main style={ESTILO}>
      <h1>Política de privacidad</h1>
      <p className="sub">Cerebro de Lu · Última actualización: 30 de noviembre de 2026</p>

      <h2>Qué es esta aplicación</h2>
      <p>
        Cerebro de Lu es una aplicación personal y de uso privado para organizar el día: pendientes, metas, gastos, hábitos,
        notas, jornada, agenda y correos por revisar. Incluye un asistente de inteligencia artificial («Lu») que responde preguntas con la información de la propia persona. Solo puede usarla la persona que la administra. No es un servicio público ni se ofrece a terceros.
      </p>

      <h2>Qué información usa</h2>
      <ul>
        <li><b>Cuenta de Google para iniciar sesión:</b> el correo y el nombre de la cuenta, solo para identificar a la persona autorizada.</li>
        <li>
          <b>Google Calendar (solo lectura):</b> cuando se conecta una cuenta de Google, la aplicación lee los eventos de los calendarios
          elegidos para mostrar la agenda de hoy y de mañana. Guarda únicamente el título, la hora de inicio y fin y un detalle corto de cada evento.
          No guarda la lista de invitados, enlaces de reunión ni archivos adjuntos. Por defecto no crea, cambia ni borra eventos. Si la persona activa «agendar» en una cuenta, la aplicación también puede crear eventos nuevos en sus calendarios, solo los que la propia persona aprueba, sin invitar a nadie ni enviar correos; nunca mueve ni borra eventos existentes.
        </li>
        <li>
          <b>Gmail (solo lectura, opcional por cuenta):</b> si la persona activa los correos de una cuenta, la aplicación lee los correos no leídos de la
          bandeja de entrada de los últimos 7 días, sin promociones ni redes sociales. Guarda únicamente el remitente, el asunto, un fragmento corto
          (hasta 200 caracteres), la fecha y la etiqueta que indica a qué proyecto pertenece. No guarda el cuerpo completo, los destinatarios ni los adjuntos,
          y no responde, envía, archiva ni borra ningún correo.
        </li>
        <li><b>Datos que la propia persona escribe:</b> pendientes, gastos, notas, hábitos y similares.</li>
      </ul>

      <h2>Dónde se guarda y con quién se comparte</h2>
      <p>
        Los datos se guardan en una base de datos de Supabase protegida con acceso por usuario, y la aplicación se aloja en Vercel.
        Estos proveedores solo procesan la información para que la aplicación funcione. La información no se vende, no se usa para publicidad
        y no se comparte con otros terceros.
      </p>

      <h2>Asistente de inteligencia artificial</h2>
      <p>
        Cuando la persona le hace una pregunta a Lu, la aplicación envía a Anthropic (el proveedor del modelo de IA, mediante su API) la pregunta y solo
        los fragmentos de información necesarios para responderla: por ejemplo pendientes, agenda, gastos, notas y, en el caso de los correos, remitente,
        asunto y fragmento. Anthropic los procesa para generar la respuesta; según las condiciones de su API, no los usa para entrenar sus modelos.
        Hay temas que se dejan fuera del asistente a propósito y nunca se envían. El asistente solo lee y propone: cualquier cambio (crear o marcar como
        hechos los pendientes, registrar gastos, agendar un evento, guardar la jornada, el plan de la semana, algo en la Biblioteca o un recuerdo) lo revisa y aprueba la persona
        antes de hacerse. La conversación no se guarda. Si la persona adjunta la foto de un recibo, la foto se reduce en el navegador y se envía a Anthropic únicamente para leerla en esa respuesta; la aplicación no la guarda: solo queda, si la persona lo aprueba, el gasto leído (fecha, lugar, categoría y valor). Lo mismo vale para un PDF o un Word que la persona adjunte (de un Word se extrae el texto en el navegador): se envía a Anthropic solo para esa respuesta y no se guarda. Si la persona usa el dictado por voz, el audio lo procesa el servicio de reconocimiento de voz del propio
        navegador (en Chrome, el de Google); la aplicación no recibe ni guarda el audio, solo el texto que el navegador devuelve.
      </p>

      <h2>Uso limitado de la información de Google</h2>
      <p>
        El uso y la transferencia a cualquier otra aplicación de la información recibida de las API de Google se ajustará a la
        Política de datos de usuario de los servicios de las API de Google, incluidos los requisitos de uso limitado.
        La información de Google Calendar y de Gmail solo se usa para mostrar la agenda y los correos por revisar dentro de esta aplicación y para que
        el asistente responda a la persona dueña de la cuenta. No se usa para publicidad, no se vende ni se transfiere a terceros, salvo al proveedor del
        modelo de IA descrito arriba y únicamente para generar esas respuestas. No se usa para entrenar modelos de inteligencia artificial generalizados.
        Ninguna persona lee estos datos, salvo la propia titular.
      </p>

      <h2>Cuánto tiempo se conserva y cómo borrarla</h2>
      <ul>
        <li>Los eventos de la agenda se reemplazan en cada sincronización y se eliminan los de días anteriores.</li>
        <li>Los correos guardados se reemplazan en cada sincronización (lo que ya se leyó o archivó en Gmail desaparece) y nada de más de 8 días se conserva.</li>
        <li>Al desconectar una cuenta, se eliminan sus credenciales, sus eventos y sus correos guardados.</li>
        <li>
          En cualquier momento puedes retirar el acceso desde tu cuenta de Google, en
          {' '}<a href="https://myaccount.google.com/permissions" rel="noopener noreferrer">myaccount.google.com/permissions</a>.
        </li>
      </ul>

      <h2>Contacto</h2>
      <p>
        {contacto
          ? <>Para preguntas o solicitudes sobre esta política, escribe a <b>{contacto}</b>.</>
          : <>Para preguntas o solicitudes sobre esta política, usa el correo de asistencia que aparece en la pantalla de permisos de Google al conectar una cuenta.</>}
      </p>
    </main>
  );
}
