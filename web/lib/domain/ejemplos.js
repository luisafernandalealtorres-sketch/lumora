// Ejemplos de referencia para las pantallas vacías. Son TEXTOS FIJOS y genéricos (sin datos de nadie): no se guardan, no cuentan en ninguna
// cifra y Lu no los ve. Solo sirven para que Luisa vea cómo se llena cada formulario; «Usar este ejemplo» los copia al formulario para que los cambie.

export const EJEMPLOS = {
  pendiente: { texto: 'Enviar la cotización al cliente' },
  nota: {
    titulo: 'Ideas para la reunión del lunes',
    contenido: 'Llevar el avance del demo.\nPreguntar por el presupuesto del evento.\nDefinir quién revisa el contrato.',
    etiquetas: 'reunion, ideas',
  },
  biblioteca: {
    titulo: 'Cómo preparar un evento sin estrés',
    fuente: 'Blog de producción de eventos',
    tipo: 'articulo',
    resumen: 'Planea con una lista de proveedores. Confirma todo 48 horas antes. Ten un plan B para cada punto crítico.',
    etiquetas: 'eventos, planeacion',
  },
  meta: {
    titulo: 'Lanzar la primera versión de mi proyecto',
    descripcion: 'Tenerla funcionando y probada con 3 personas.',
  },
  habito: { nombre: 'Caminar 30 minutos', modo: 'manual', frecuencia: 'diaria', minutos: '30' },
  jornada: {
    relato: 'Hoy avancé con la cotización y tuve la reunión de seguimiento. Me faltó tiempo para el demo.',
    b1: 'Envié la cotización',
    b2: 'La reunión de seguimiento fue a tiempo',
    b3: 'Caminé 30 minutos',
    no_salio: 'No avancé con el demo porque la reunión se alargó.',
    mejora_manana: 'Bloquear una hora por la mañana para el demo.',
  },
  gasto: { lugar: 'Almuerzo', categoria: 'Comida', valor: '25000' },
  presupuesto: { categoria: 'Comida', monto: '600000' },
  ingreso: { fuente: 'Pago de un cliente', valor: '1500000' },
  deuda: { nombre: 'Tarjeta de crédito', tipo: 'debo', total: '2000000', saldo: '1200000', cuota: '150000' },
  medida: { tipo: 'Peso', unidad: 'kg', valor: '62.5' },
  objetivo: { titulo: 'Llegar a 62 kg', tipo: 'Peso', meta: '62' },
  habitoSalud: { nombre: 'Tomar agua', tipo: 'cantidad', unidad: 'vasos', objetivo: '8', veces: '7' },
  recurrente: { nombre: 'Internet del hogar', valor: '90000', dia: '5', categoria: 'Servicios' },
};

/** Líneas de un texto de varias líneas, sin vacías (para mostrarlas en la tarjeta). */
export const lineasDe = texto => String(texto ?? '').split('\n').map(l => l.trim()).filter(Boolean);
