// Reduce y comprime una foto antes de subirla (propuesta, 7.2: "manejo controlado de evidencias").
// Una foto de celular de 4 MB queda en unos 200–400 KB, algo importante con la conexión de las ZNI.
export async function comprimirImagen(archivo: File, ladoMaximo = 1600, calidad = 0.75): Promise<Blob> {
  if (!archivo.type.startsWith('image/')) {
    throw new Error('El archivo elegido no es una imagen.');
  }

  // createImageBitmap respeta la orientación de la foto (EXIF) en los navegadores actuales.
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
  const ancho = Math.round(imagen.width * escala);
  const alto = Math.round(imagen.height * escala);

  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  lienzo.getContext('2d')!.drawImage(imagen, 0, 0, ancho, alto);
  imagen.close();

  return new Promise((resolver, rechazar) => {
    lienzo.toBlob(
      (blob) => (blob ? resolver(blob) : rechazar(new Error('No se pudo procesar la imagen.'))),
      'image/jpeg',
      calidad,
    );
  });
}

// 245760 → "240 KB"
export function tamanoLegible(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
