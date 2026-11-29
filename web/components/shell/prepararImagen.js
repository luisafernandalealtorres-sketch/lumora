import { TIPOS_IMAGEN, MAX_BASE64_POR_IMAGEN, dimensionesReducidas } from '@/lib/asistente/imagenes';

// Prepara la foto de un recibo en el navegador: la reduce (lado largo 1568 px) y la convierte a JPEG, así pesa poco y se lee igual.
// Devuelve { media_type, datos (base64 sin prefijo), vista (URL temporal para mostrarla) }. La foto NO se guarda: solo viaja con el mensaje.
// Lanza un Error con `codigo`: 'tipo' (no es una imagen), 'lectura' (el navegador no pudo abrirla) o 'pesada' (sigue siendo muy grande).

const aBase64 = async blob => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let texto = '';
  for (let i = 0; i < bytes.length; i += 0x8000) texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(texto);
};

export async function prepararImagen(archivo) {
  const falla = codigo => Object.assign(new Error(codigo), { codigo });
  if (!archivo || !(TIPOS_IMAGEN.includes(archivo.type) || /^image\//.test(archivo.type))) throw falla('tipo');
  let mapa;
  try { mapa = await createImageBitmap(archivo, { imageOrientation: 'from-image' }); } catch { throw falla('lectura'); }
  const { ancho, alto } = dimensionesReducidas(mapa.width, mapa.height);
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho; lienzo.height = alto;
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = 'white'; ctx.fillRect(0, 0, ancho, alto);   // fondo blanco para fotos con transparencia
  ctx.drawImage(mapa, 0, 0, ancho, alto);
  mapa.close?.();
  for (const calidad of [0.85, 0.7, 0.55]) {
    const blob = await new Promise(r => lienzo.toBlob(r, 'image/jpeg', calidad));
    if (!blob) throw falla('lectura');
    const datos = await aBase64(blob);
    if (datos.length <= MAX_BASE64_POR_IMAGEN) return { media_type: 'image/jpeg', datos, vista: URL.createObjectURL(blob) };
  }
  throw falla('pesada');
}

export const MENSAJES_FOTO = {
  tipo: 'Eso no parece una foto. Elige una imagen (JPG, PNG o WEBP).',
  lectura: 'No pude abrir esa foto. Prueba con otra o tómala de nuevo.',
  pesada: 'La foto es demasiado pesada incluso reducida. Prueba con otra.',
};
