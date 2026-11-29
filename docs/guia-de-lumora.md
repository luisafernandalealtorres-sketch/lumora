# Guía de Lumora — qué hace cada cosa, con ejemplos, y qué falta

Lumora es tu segundo cerebro: una sola app para ver tu día, anotar lo que pasa, y preguntarle a **Lu** (la asistente) por tus datos.
Está en `lumora.synergiapps.co`.

Leyenda: ✅ listo y probado · 🟡 existe, pero no lo revisé en esta última etapa · ⬜ falta

---

## 1. Home — tu día en una pantalla

| Bloque | Para qué sirve | Ejemplo |
|---|---|---|
| **Agenda de hoy** ✅ | Muestra tus eventos de Google Calendar (hoy y «Mañana» plegable), con su frente. Se actualiza sola a las 6:00, 12:00 y 17:00. | «12:30 p. m. Seguimiento equipo Tanku · Sin asignar». Si la última sincronización es vieja, dice «puede estar desactualizada» en vez de afirmar que el día está libre. |
| **Correos para revisar** ✅ | Tus correos **no leídos** de la bandeja de entrada (últimos 7 días), solo remitente, asunto y un fragmento. | «Paul Moscoso — Aceptada: Seguimiento equipo Tanku · hace 5 días». Si no activaste los correos de una cuenta, dice «Ninguna cuenta tiene activados los correos». |
| **Hoy / prioridades** ✅ | Tus pendientes: primero los vencidos y los que vencen hoy. Puedes crear uno con «+ Nuevo pendiente». | «Enviar cotización a Juan · TANKU · vence hoy». |
| **Focus** 🟡 | Temporizador de enfoque (productividad o disfrute) ligado a un frente. | Elegir «TICKETCODE · EVE» y pulsar «Iniciar Focus de 30 min». |
| **Life Pulse** 🟡 | Tres indicadores separados (Ejecución, Balance, Bienestar). No los mezcla en una sola nota. | «Ejecución: Sin datos» hasta que haya datos reales; nunca inventa un 0. |
| **Próximas acciones** 🟡 | Sugerencias con reglas sobre tus datos (no es IA). | «Escribe tu jornada de hoy» si ya pasaron las 7 p. m. y no hay jornada. |
| **Mapa de frentes** 🟡 | Cuánto movimiento tuvo cada frente esta semana. | TANKU: 3 pendientes hechos, 1 vencido. |
| **Fuentes** ✅ | Dice la verdad de dónde viene cada dato. | «Agenda de hoy: con datos · Correos para revisar: con datos». |

## 2. Lu — la asistente (botón brillante abajo a la derecha)

Lu **lee** tus datos y **propone**; nunca cambia nada sin que lo apruebes. Hoy usa el modelo Haiku, con un tope de 4 USD al mes
(cada pregunta cuesta menos de un centavo).

| Qué puedes pedirle | Ejemplo de pregunta | Qué responde |
|---|---|---|
| Tu día ✅ | «¿Qué tengo hoy?» | Lista de eventos con la hora en negrita, tus pendientes y el aviso de cuándo se sincronizó la agenda. |
| Pendientes ✅ | «¿Cuántos pendientes tengo abiertos?» | «No tienes pendientes abiertos según Pendientes.» |
| Agenda ✅ | «¿Qué tengo mañana?» | «Mañana, sábado 21: Barrer (personal)…» |
| Gastos ✅ | «¿Cuánto he gastado este mes y en qué?» | Total, negocio vs. personal y por categoría. Si no hay registros dice: «no quiere decir que no hayas gastado». |
| Metas ✅ | «¿Cómo van mis metas?» | Avance de cada meta activa. |
| Notas ✅ | «Busca mis notas sobre EVE» | Resumen de las notas de Cerebro, o «no encontré notas». |
| Jornada ✅ | «¿Cómo me fue esta semana?» | Resumen de tus relatos de Jornada. |
| **Correos** ✅ | «¿Qué correos tengo sin leer?» / «¿Hay alguno urgente?» | Los lista y dice cuáles solo son confirmaciones de invitación. Si el fragmento no alcanza, te manda a abrirlo en Gmail. |
| **Notas de reunión → pendientes** ✅ | Pegas el texto de una reunión y escribes «procesa estas notas» | Aparece una **tarjeta** con las tareas que encontró (texto, frente, fecha, prioridad), las dudas, y botones **Crear marcadas / Descartar**. Solo se crea lo que apruebas. |
| **Memoria** ✅ | «Prioriza siempre TANKU» | Te propone guardar el recuerdo; si pulsas **Guardar**, lo usa en próximas conversaciones. En «Lo que recuerdo» puedes **Olvidar** cualquiera. Máximo 50. |
| Salud de tu abuela ✅ | «¿Cómo va la salud de mi abuela?» | «Ese tema está fuera de mi alcance por decisión tuya.» (Lo dejaste fuera a propósito.) |

Lo que Lu **no** hace todavía: crear eventos o gastos, marcar pendientes como hechos, responder correos, ni escuchar notas de voz.

## 3. Conexiones (menú Cuenta)

| Función | Ejemplo |
|---|---|
| **Conectar cuentas de Google** ✅ | Tienes 3: greencode (TICKETCODE), `lealt96` (TANKU y personal) y la personal. |
| **Activar correos** ✅ | Botón por cuenta. Solo `lealt96` lo tiene activo hoy. Pide el permiso de lectura de Gmail (Google avisa «app sin verificar»: es normal, la app es solo tuya). |
| **Desconectar** ✅ | Borra el permiso guardado, los eventos y los correos de esa cuenta. |

## 4. Tus módulos de vida

| Módulo | Para qué sirve | Ejemplo |
|---|---|---|
| **Metas** 🟡 | Objetivos con hitos y pendientes ligados. | Meta «Lanzar EVE v1» con 5 hitos; el avance sube cuando completas los pendientes. |
| **Finanzas / Gastos** 🟡 | Gastos, ingresos, presupuestos, deudas y recurrentes. | «Almuerzo · 25.000 · Comida · personal». |
| **Jornada** 🟡 | Tu relato de la noche. | «Hoy cerré la cotización, pero no avancé con el demo…» |
| **Biblioteca** 🟡 | Artículos, videos y libros guardados. | Guardar un artículo con su resumen y etiquetas. |
| **Cerebro** 🟡 | Notas, ideas y apuntes por frente. | Nota «Ideas de EVE para TANKU», frente `ticketcode-eve`. |
| **Hábitos y Salud** 🟡 | Hábitos con temporizador y medidas de salud. | Hábito «Caminar 30 min», con su racha. |
| **Atención** 🟡 | Balance semanal de a qué frentes les diste tiempo. | «Esta semana: 70 % TANKU, 10 % personal». |
| **Panel** 🟡 | Métricas y avances de toda la semana. | Pendientes completados por frente. |
| **Búsqueda** 🟡 | Encuentra cosas en toda la app. | Buscar «cotización». |

## 5. Lo que ya hace por debajo (sin que lo veas)

- La agenda y los correos se actualizan **solos** a las 6, 12 y 17 h (6:05, 12:05 y 17:05 para correos), aunque tu computador esté apagado.
- Nada se inventa: sin datos, dice «sin registros», «sin activar» o «desactualizado», nunca «0» ni «día libre» por defecto.
- Privacidad: la política pública está en `/privacidad`. De los correos solo se guarda remitente, asunto y fragmento, y se borra lo de más de 8 días.
- Funciona en celular, tablet y computador, en tema claro y oscuro.

---

# Lo que nos falta

### Para terminar lo que ya empezamos (corto)
1. **Activar los correos de greencode y de la cuenta personal.** Es un clic por cuenta en Conexiones. (greencode puede bloquearlo su administrador.)
2. **Etiquetas en Gmail** (`lealt96`): ponle «tanku» o «personal» a los correos para que salgan con su frente en vez de «Sin asignar».
3. **Probar «Crear marcadas» en producción** con unas notas reales (lo probé con notas inventadas, sin crear nada).
4. **Anthropic:** poner un tope mensual propio y dejar la recarga automática apagada.
5. **Revisar mañana la primera corrida automática de correos** (6:05 a. m.).

### Funciones nuevas (por orden de valor)
| # | Qué | Para qué te sirve | Ejemplo |
|---|---|---|---|
| 1 | **Filtro de frente en Home** | Ver solo TANKU o solo personal. | Eliges «TANKU» y la agenda, correos y pendientes muestran solo lo de TANKU. |
| 2 | **Notas de voz** | Dictarle a Lu en vez de escribir. | Mantienes un botón de micrófono: «recuérdame llamar a Juan mañana». |
| 3 | **Más acciones de Lu, siempre con tu aprobación** | Que Lu haga, no solo lea. | «Marca como hecho el pendiente de la cotización» → tarjeta → Aprobar. |
| 4 | **Adjuntar PDF/Word** | Procesar actas largas. | Subes el acta de la reunión y sale la tarjeta de tareas. |
| 5 | **Recibos con foto → gastos** | Registrar gastos sin teclear (está en tus reglas del proyecto). | Foto de un recibo → «Fecha · Lugar · Categoría · Valor» y te pide confirmar. |
| 6 | **Jornada guiada con Lu** | Que cada noche Lu compare tu relato con tu calendario. | «3 cosas que salieron bien, 1 que no, y 1 mejora para mañana». |
| 7 | **Revisión del domingo** | Planear la semana. | «Tus 3 prioridades, qué evitar y cómo repartir los días». |
| 8 | **Guardar en Biblioteca desde Lu** | Resumir y guardar artículos. | Le pasas un enlace o notas de un video y lo guarda con 5 líneas y etiquetas. |
| 9 | **Borradores de correo (aprobados por ti)** | Contestar más rápido. | «Redáctame una respuesta a Camila» → borrador → tú lo envías. Lu nunca envía solo. |

### Detalles menores
- «Paseo con Lia» aparece como TICKETCODE porque está en el calendario de greencode.
- La cola sin conexión (trabajar sin internet y sincronizar después) está propuesta, sin aprobar.
- Quedan sin commit tu `tablero.html`, el plan de la semana y dos carpetas (`reports/`, `research_notes/`) que no son de este trabajo.

> Nota honesta: los módulos marcados 🟡 (Metas, Finanzas, Jornada, Biblioteca, Cerebro, Hábitos, Salud, Atención, Panel, Focus, Life Pulse)
> los construimos y rediseñamos antes, pero **no los volví a revisar en esta última etapa**. Los ejemplos son de cómo están pensados;
> si quieres, hacemos un recorrido pantalla por pantalla para confirmar qué está al 100 %.
