# Guía de Lumora — qué hace cada cosa, con ejemplos, y qué falta

Lumora es tu segundo cerebro: una sola app para ver tu día, anotar lo que pasa y preguntarle a **Lu** (la asistente) por tus datos.
Está en `lumora.synergiapps.co`. Última actualización: 30 de noviembre de 2026.

Leyenda: ✅ listo y probado · 🟡 existe, pero no lo volví a revisar en las últimas etapas · ⬜ falta

**Reglas de la casa (valen para todo):**
- Nada se inventa: sin datos dice «sin registros», «sin activar» o «desactualizado», nunca «0» ni «día libre» por defecto.
- Lu **lee y propone**; cada cosa que cambia datos sale como una **tarjeta que tú apruebas**. Lu nunca guarda, crea ni envía nada por su cuenta.
- Los temas que dejaste fuera a propósito (la salud de tu abuela) Lu ni los mira: dice que están fuera de su alcance.

---

## 1. Home — tu día en una pantalla

| Bloque | Para qué sirve | Ejemplo |
|---|---|---|
| **Agenda de hoy** ✅ | Eventos de tus calendarios de Google (hoy y «Mañana» plegable), con su frente. Se actualiza sola a las 6:00, 12:00 y 17:00. | «12:30 p. m. Seguimiento equipo Tanku · Sin asignar». Si la sincronización es vieja, avisa en vez de decir «día libre». |
| **+ Nuevo evento** ✅ | Crea un evento en Google Calendar desde la tarjeta de agenda. Pide título, fecha, hora, duración (o «todo el día»), calendario y nota. Avisa si se cruza con algo, sin bloquearte. No invita a nadie. | «Reunión con Juan · jueves 3:00 p. m. · 1 h · Calendario Personal». Necesita «Activar agendar» en Conexiones. |
| **Correos para revisar** ✅ | Tus correos **no leídos** de la bandeja de entrada (7 días): remitente, asunto y un fragmento. | «Paul Moscoso — Aceptada: Seguimiento equipo Tanku · hace 5 días». Sin activar, dice «Ninguna cuenta tiene activados los correos». |
| **Hoy / prioridades** ✅ | Tus pendientes: vencidos y los que vencen hoy primero. | «Enviar cotización a Juan · TANKU · vence hoy». |
| **Filtro de frente** ✅ | El selector de la barra superior filtra Home por frente: agenda, correos, pendientes, metas, gastos y notas. Un aviso dice cuánto se oculta. | Eliges TICKETCODE → «2 eventos de otros frentes o sin asignar no se muestran». Se quita con «Quitar filtro». |
| **Focus** 🟡 | Temporizador de enfoque ligado a un frente. | «TICKETCODE · EVE», sesión de 30 min. |
| **Life Pulse** 🟡 | Tres indicadores separados: Ejecución, Balance y Bienestar. | «Ejecución: Sin datos» hasta que haya datos reales. |
| **Próximas acciones** 🟡 | Sugerencias con reglas sobre tus datos (no es IA). | «Escribe tu jornada de hoy» si pasan las 7 p. m. sin jornada. |
| **Mapa de frentes** 🟡 | Cuánto movimiento tuvo cada frente esta semana. | TANKU: 3 pendientes hechos, 1 vencido. |
| **Fuentes** ✅ | Dice la verdad de dónde viene cada dato. | «Agenda: con datos · Correos: con datos». |

**Tarjetas de ejemplo ✅:** en las pantallas vacías (Home, Cerebro, Biblioteca, Metas, Hábitos, Jornada, Finanzas —gasto, ingreso, presupuesto, pago fijo y deuda— y Salud —hábito, medida y objetivo—) aparece una tarjeta gris marcada «Ejemplo · No son tus datos». **«Usar este ejemplo»** lo copia al formulario para que lo cambies por lo tuyo; no guarda nada por sí sola ni cuenta en tus cifras.

## 2. Lu — la asistente (botón brillante abajo a la derecha)

Modelo Haiku, con un tope de 4 USD al mes (cada pregunta cuesta menos de un centavo). Puedes escribirle o **dictarle** con el botón **Dictar** (micrófono): el audio lo procesa el servicio de voz de tu navegador y la app no lo guarda.

### Lo que puede decirte (solo lee)
| Pregunta | Qué responde |
|---|---|
| «¿Qué tengo hoy?» ✅ | Lista de eventos con la hora en negrita, tus pendientes y cuándo se sincronizó la agenda. |
| «¿Qué tengo esta semana?» ✅ | Los eventos de hoy y de los 7 días siguientes, por día. |
| «¿Cuánto he gastado este mes y en qué?» ✅ | Total, negocio vs. personal y por categoría. Si no hay registros: «no quiere decir que no hayas gastado». |
| «¿Qué correos tengo sin leer?» / «¿hay alguno urgente?» ✅ | Los resume y dice cuáles solo son confirmaciones. Si el fragmento no alcanza, te manda a abrirlo en Gmail. Solo ve remitente (sin dirección), asunto y fragmento. |
| Pendientes, metas, notas, jornada ✅ | «¿Cómo van mis metas?», «Busca mis notas sobre EVE», «¿Cómo me fue esta semana?». |

### Lo que puede proponerte (con tarjeta que apruebas)
| Le dices | Lu propone | Tú haces |
|---|---|---|
| **Adjuntas un PDF o un Word (.docx)** ✅ (botón **Adjuntar PDF o Word**) y dices «procesa esta acta» | Las tareas del documento con sus dudas, igual que con notas pegadas | Editas y **Crear marcadas** |
| Pegas notas de una reunión y «procesa estas notas» ✅ | Tareas con frente, fecha y prioridad, más las dudas | Editas y pulsas **Crear marcadas** |
| «Crea un pendiente para llamar a Juan» ✅ | Una tarjeta con ese pendiente | **Crear marcadas** |
| «Marca como hecho el pendiente de la cotización» ✅ | Los pendientes que coinciden | **Marcar hechos** |
| «Gasté 25.000 en un almuerzo y 12.500 en un taxi» ✅ | Dos gastos (lugar, valor, categoría) | Eliges el frente y **Registrar marcados** |
| **Foto de un recibo** ✅ (botón **Tomar foto**, que abre la cámara en el celular, o **Elegir foto** de la galería) | Lee fecha, lugar, total y categoría y propone UN gasto con el total: «28/11/2026 | Restaurante El Corral | Comida | $ 42.350». Si no se lee algo, te pregunta en vez de adivinar; te pregunta si es de negocio o personal | Revisas, eliges el frente y **Registrar marcados** |
| Le cuentas tu día («mi jornada de hoy: …») ✅ | 3 cosas que salieron bien, 1 o 2 que no, 1 mejora para mañana (comparando con tu agenda) y tu jornada para guardar | **Guardar jornada** (si ya hay una de ese día, avisa que se reemplaza) |
| «Hazme la revisión de la semana» ✅ | 3 prioridades, qué evitar y cómo repartir los días, según tu agenda, pendientes, metas y jornada | **Guardar plan** (queda en Jornada) |
| «Guarda esta idea…» / «Me entraron $1.500.000 de un cliente» / «Quiero la meta de lanzar EVE, con estos pasos…» ✅ | Una tarjeta de **nota**, **ingreso** o **meta con hitos**, que revisas | **Guardar nota**, **Registrar marcados** o **Crear meta** |
| «Pesé 61,8 kilos» / «Presupuesto de 700 mil para Comida» / «Pago el arriendo 1.800.000 el día 5» / «Le debo 3 millones al banco» / «Crea el hábito de 8 vasos de agua» ✅ | Una tarjeta de **medida de salud**, **presupuesto**, **pago fijo**, **deuda** o **hábito** | **Anotar medida**, **Guardar presupuesto**, **Crear pago fijo**, **Registrar deuda** o **Crear hábito** |
| «Hoy tomé 5 vasos de agua» / «Ya hice ejercicio» ✅ | Una tarjeta con el avance del hábito (Lu busca el hábito en tu lista) | **Anotar avance** |
| «Redáctale un correo a Camila diciéndole que…» ✅ (requiere **Activar redactar y ordenar** en Conexiones) | Una tarjeta con el borrador (para, asunto, mensaje) que editas | **Guardar borrador**: queda en la carpeta Borradores de tu Gmail; **nada se envía**, lo envías tú desde Gmail |
| «Ya revisé el correo del newsletter, quítalo» ✅ (mismo permiso) | Una tarjeta con la lista de correos y una casilla por cada uno | **Mover a la papelera**: se recuperan desde la papelera de Gmail durante 30 días; nunca se borran para siempre |
| Pegas un artículo o tus notas de un video o libro ✅ | Resumen de 5 líneas con etiquetas | **Guardar en Biblioteca** |
| «Agéndame una reunión con Juan el jueves a las 3» ✅ | El formulario de evento ya relleno; avisa si se cruza con algo | Eliges el calendario y **Crear evento** |
| «Prioriza siempre TANKU» ✅ | Un recuerdo para guardar | **Guardar**; en «Lo que recuerdo» puedes **Olvidar** (máx. 50) |

**Sobre los archivos:** un PDF de hasta unos 2 MB o un Word con texto. Del Word se extrae el texto en tu navegador; el archivo no se guarda y lo que diga se trata como datos, nunca como órdenes. Un .doc antiguo hay que guardarlo como .docx.

**Sobre las fotos:** se reducen en tu navegador y se envían a Anthropic solo para leerlas en esa respuesta; la app no las guarda (solo queda el gasto si lo apruebas). Cada foto cuesta unas décimas de centavo.

**Ajustes de Lu ✅ (menú Cuenta, o el botón de ajustes en el encabezado del chat):** lo que Lu recuerda (con **Olvidar** y un campo para agregar el tuyo), cuánto llevas gastado del tope del mes, cómo se comporta Enter y si salen las sugerencias (se guarda en cada dispositivo), y qué frentes Lu no ve (solo lectura: se cambia en el servidor).

**Lo que Lu no puede:** abrir enlaces ni ver videos (si le das solo un enlace, te pide el texto o tus notas), mover o borrar eventos, responder o enviar correos, ni ver lo que dejaste fuera (salud de tu abuela).

## 3. Conexiones (menú Cuenta)

Cada cuenta de Google tiene tres capacidades, **cada una opcional y por cuenta**. Al reconectar, la app vuelve a pedir todas las que ya tenía.

| Capacidad | Para qué | Estado hoy |
|---|---|---|
| **Agenda** (siempre) ✅ | Leer tus eventos para Home y Lu | Las 3 cuentas conectadas |
| **Correos** ✅ | Leer tus no leídos (remitente, asunto, fragmento) | Solo `lealt96`; faltan greencode y la personal |
| **Agendar** ✅ | Crear eventos desde Home y con Lu (sin invitar a nadie) | Listo en la app; falta agregar el permiso en Google Cloud y activarlo |
| **Desconectar** ✅ | Borra el permiso guardado, los eventos y los correos de esa cuenta | |

Google mostrará la advertencia «app sin verificar»: es normal, la app es solo tuya («Configuración avanzada» → continuar).

## 4. Mis proyectos (menú Cuenta) ✅

Aquí cambias los nombres de tus proyectos y creas los nuevos.
- **Renombrar:** «Jardín de mamá» → «Jardín». No pierdes nada: tus pendientes, notas, metas y gastos siguen en el mismo proyecto.
- **Crear:** nombre y **área** (TANKU, TICKETCODE, Personal, Salud, Familia u Otros). El área decide el color y dónde cuenta en Home, el Panel y el mapa; **no se puede cambiar después**. Ejemplo: «Mascotas» en Familia.
- **Archivar / Recuperar:** el proyecto deja de salir en los selectores, pero sus datos se conservan. **No se pueden borrar proyectos.**
- Solo la persona propietaria de la app puede cambiarlos. Lu y Home usan los nombres nuevos solos.

## 5. Tus módulos de vida 🟡

Los construimos y rediseñamos antes y hoy están **vacíos** (0 pendientes, 0 gastos, 0 metas…): por eso muestran tarjetas de ejemplo. Cargan sin errores; no probé cada botón en las últimas etapas.

| Módulo | Para qué sirve | Ejemplo |
|---|---|---|
| **Metas** | Objetivos con hitos y pendientes ligados; el avance sube al completarlos | «Lanzar la primera versión de mi proyecto», 5 hitos, va en 40 % |
| **Atención** | Balance semanal de a qué frentes les diste tu **enfoque**: cada sesión de Focus suma 1 punto al frente; tú pones un objetivo de puntos por frente | Objetivo 10 para TANKU; llevas 6 → balance parcial |
| **Finanzas / Gastos** | Gastos, ingresos, presupuestos, deudas y pagos recurrentes | «Almuerzo · Comida · $25.000»; «Internet del hogar · $90.000 · día 5» |
| **Jornada** | Tu relato de la noche, tus 3 cosas buenas y el plan de la semana | «Hoy cerré la cotización… Mejora: bloquear una hora para el demo» |
| **Biblioteca** | Artículos, videos y libros guardados, con resumen y etiquetas | «Cómo preparar un evento sin estrés» |
| **Cerebro** | Notas, ideas y apuntes por frente | «Ideas para la reunión del lunes» |
| **Hábitos y Salud** | Hábitos con temporizador y medidas de salud | «Caminar 30 minutos», con su racha |
| **Panel, Life Pulse, Búsqueda** | Métricas de la semana, tres indicadores y búsqueda en toda la app | Buscar «cotización» |

**Metas vs. Atención en una frase:** Metas responde «¿qué logré?» y Atención responde «¿en qué gasté mi enfoque?».

## 6. Lo que ya hace por debajo

- La agenda (hoy y 7 días) se sincroniza sola a las 6:00, 12:00 y 17:00, y los correos a las 6:05, 12:05 y 17:05, aunque tu computador esté apagado.
- Privacidad: política pública en `/privacidad`. De los correos solo se guarda remitente, asunto y fragmento, y se borra lo de más de 8 días. Lo que Lu consulta se envía a Anthropic para responderte, y la política lo dice.
- Funciona en celular, tablet y computador, en tema claro y oscuro.

---

# Lo que nos falta

### Tu parte
1. **Google Cloud:** agregar el permiso `calendar.events` en «Acceso a los datos» y luego **Activar agendar** en Conexiones.
2. **Activar correos** en greencode y en la cuenta personal, si los quieres.
3. **Etiquetas en Gmail** (`lealt96`): «tanku» o «personal», para que los correos salgan con su frente.
4. **Probar con datos reales** las tarjetas de Lu (notas de reunión, gastos, jornada, Biblioteca) y **la foto de un recibo real** desde el celular (lo probé con un recibo dibujado en el navegador).
5. **Anthropic:** tope mensual propio y recarga automática apagada.

### Funciones por hacer
| Qué | Para qué te sirve | Ejemplo |
|---|---|---|
| **Borradores de correo (aprobados por ti)** ⬜ | Contestar más rápido | «Redáctame una respuesta a Camila» → borrador → tú lo envías. Lu nunca envía solo |
| **Mover o borrar eventos** ⬜ | Cambiar el calendario desde la app | «Pasa la reunión del jueves al viernes» → tarjeta → Aprobar |

### Detalles menores
- «Paseo con Lia» aparece como TICKETCODE porque está en el calendario de greencode.
- La cola sin conexión (trabajar sin internet y sincronizar después) está propuesta, sin aprobar.
- El primer envío automático de correos se revisa el 30 de noviembre a primera hora.
