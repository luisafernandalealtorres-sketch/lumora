// Dictado por voz del chat de Lu. Lógica pura: lo que dice el reconocimiento de voz del navegador se une al texto que ya había y los errores se explican.
// El audio lo procesa el servicio de voz del propio navegador (en Chrome, el de Google): la app no lo recibe ni lo guarda.

export const IDIOMA_DICTADO = 'es-CO';

/** Texto escrito + lo dictado, con un solo espacio entre ambos y sin espacios al inicio ni al final. */
export function unirDictado(base, dictado) {
  const a = String(base ?? '').replace(/\s+$/, '');
  const d = String(dictado ?? '').replace(/\s+/g, ' ').trim();
  if (!d) return String(base ?? '');
  return a ? `${a} ${d}` : d;
}

/** Texto reconocido de un evento de resultados (lista de alternativas), unido en orden. */
export function textoDeResultados(resultados) {
  return Array.from(resultados ?? []).map(r => r?.[0]?.transcript ?? '').join(' ').replace(/\s+/g, ' ').trim();
}

const MENSAJES = {
  'not-allowed': 'El navegador no tiene permiso para usar el micrófono. Actívalo en la barra de direcciones.',
  'service-not-allowed': 'El navegador no deja usar el dictado en esta página.',
  'no-speech': 'No te escuché. Pulsa el micrófono y habla otra vez.',
  'audio-capture': 'No encuentro un micrófono conectado.',
  network: 'El dictado necesita internet y ahora no pudo conectarse.',
  'language-not-supported': 'Tu navegador no entiende el dictado en español.',
};

/** Mensaje claro para un código de error del dictado; ninguno si fue una cancelación normal. */
export function mensajeErrorDictado(codigo) {
  if (codigo === 'aborted') return '';
  return MENSAJES[codigo] ?? 'El dictado se detuvo. Intenta de nuevo o escribe el mensaje.';
}

/** Clase de reconocimiento de voz del navegador, o null si no hay (Firefox, algunos Safari). */
export function claseReconocimiento(ventana) {
  return ventana?.SpeechRecognition ?? ventana?.webkitSpeechRecognition ?? null;
}
