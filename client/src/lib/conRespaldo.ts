import { ApiError, api, esErrorDeConexion } from '@/lib/api';
import { guardarEnCache, leerDeCache } from '@/lib/almacen';
import { hayPendientes, sincronizar } from '@/lib/cola';

export interface ConRespaldo<T> {
  datos: T;
  // null si los datos vienen del servidor; si vienen del dispositivo, la fecha en que se descargaron.
  guardadoEn: string | null;
}

// Estrategia "primero la red, si no hay, el dispositivo" (HU-12):
// con conexión trae los datos y guarda una copia; sin conexión devuelve la última copia guardada.
export async function obtenerConRespaldo<T>(ruta: string, clave: string): Promise<ConRespaldo<T>> {
  try {
    // Primero se envía lo que esté en cola, para que lo que llegue del servidor ya lo incluya.
    if (navigator.onLine && (await hayPendientes())) await sincronizar();
    const datos = await api<T>(ruta);
    await guardarEnCache(clave, datos);
    return { datos, guardadoEn: null };
  } catch (err) {
    if (!esErrorDeConexion(err)) throw err; // un error del servidor (403, 404…) se muestra tal cual

    const guardado = await leerDeCache<T>(clave);
    if (!guardado) {
      throw new ApiError(0, 'No hay conexión y esta información todavía no se ha descargado en el dispositivo.');
    }
    return { datos: guardado.datos, guardadoEn: guardado.guardadoEn };
  }
}