import { ApiError, api, esErrorDeConexion } from '@/lib/api';
import { borrarOperacion, guardarOperacion, leerOperaciones } from '@/lib/almacen';
import { avisar as avisos } from '@/lib/avisos';
import { usuarioGuardado } from '@/lib/sesion';

// Cola de sincronización (HU-12, HU-13, RN-11).
// Lo que el técnico registra sin conexión se guarda aquí y se envía al servidor, en orden,
// cuando vuelve la señal. Cada operación tiene un UUID para que el servidor no la repita.

export type TipoOperacion = 'INICIAR' | 'REGISTRO' | 'FINALIZAR' | 'OBSERVACION' | 'COMPROMISO' | 'EVIDENCIA';
export type EstadoOperacion = 'PENDIENTE' | 'ERROR' | 'SINCRONIZADA';

export interface Operacion {
  id: string; // UUID creado en el dispositivo (RN-11)
  usuarioId: string; // técnico que hizo el registro: solo se envía con su sesión
  tipo: TipoOperacion;
  visitaId: string;
  visitaCodigo: string;
  ruta: string;
  metodo: 'POST' | 'PATCH';
  cuerpo: unknown;
  creadaEn: string;
  estado: EstadoOperacion;
  intentos: number;
  error: string | null;
  sincronizadaEn: string | null;
}

// Nombre del aviso que se lanza cada vez que la cola cambia (para que la pantalla se actualice).
export const EVENTO_COLA = 'sigev:cola';
const avisar = () => window.dispatchEvent(new Event(EVENTO_COLA));

// Si en el dispositivo entra otra persona, no ve ni envía los registros del técnico anterior:
// esos esperan a que él vuelva a iniciar sesión.
function delUsuarioActual(operacion: Operacion): boolean {
  const actual = usuarioGuardado.obtener()?.id;
  return actual !== undefined && (!operacion.usuarioId || operacion.usuarioId === actual);
}

// La cola del usuario actual en orden de llegada: primero lo más antiguo (por ejemplo, "iniciar" antes que "finalizar").
export async function operacionesEnOrden(): Promise<Operacion[]> {
  const todas = (await leerOperaciones<Operacion>()).filter(delUsuarioActual);
  return todas.sort((a, b) => a.creadaEn.localeCompare(b.creadaEn));
}

export async function hayPendientes(): Promise<boolean> {
  return (await operacionesEnOrden()).some((o) => o.estado === 'PENDIENTE');
}

// Agrega una operación nueva a la cola.
export async function encolar(operacion: Operacion): Promise<void> {
  await guardarOperacion(operacion);
  avisar();
}

// Envía una operación al servidor con su UUID en el encabezado.
// Las fotos viajan como archivo (Blob); lo demás, como JSON.
export function enviar<T>(operacion: Pick<Operacion, 'id' | 'ruta' | 'metodo' | 'cuerpo'>): Promise<T> {
  const { cuerpo } = operacion;
  if (cuerpo instanceof Blob) {
    return api<T>(operacion.ruta, {
      method: operacion.metodo,
      body: cuerpo,
      headers: { 'X-Operacion-Id': operacion.id, 'Content-Type': cuerpo.type || 'image/jpeg' },
    });
  }
  return api<T>(operacion.ruta, {
    method: operacion.metodo,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    headers: { 'X-Operacion-Id': operacion.id },
  });
}

let sincronizando = false;
let ultimaSincronizacion: string | null = null;
let enCurso: Promise<void> | null = null;

// Envía las operaciones pendientes, una por una y en orden (HU-13, CA1).
// Si ya hay una sincronización en marcha, no se inicia otra: se espera la misma.
export function sincronizar(): Promise<void> {
  enCurso ??= ejecutarSincronizacion().finally(() => {
    enCurso = null;
    sincronizando = false;
    avisar();
  });
  return enCurso;
}

async function ejecutarSincronizacion() {
  const pendientes = (await operacionesEnOrden()).filter((o) => o.estado === 'PENDIENTE');
  if (pendientes.length === 0) return;
  sincronizando = true;
  avisar();
  let enviadas = 0;
  let fallidas = 0;

  try {
    await enviarEnOrden();
  } finally {
    if (enviadas > 0) avisos.exito(`${enviadas} registro(s) sincronizado(s)`, 'Ya están en el servidor.');
    if (fallidas > 0) avisos.error(`${fallidas} registro(s) con error`, 'Revisa el motivo en Sincronización.');
  }

  async function enviarEnOrden() {
    for (const operacion of pendientes) {
      try {
        await enviar(operacion);
        // HU-13, CA2: el servidor confirmó → "Sincronizada"
        await guardarOperacion({
          ...operacion,
          estado: 'SINCRONIZADA',
          intentos: operacion.intentos + 1,
          error: null,
          sincronizadaEn: new Date().toISOString(),
        });
        enviadas++;
        ultimaSincronizacion = new Date().toISOString();
      } catch (err) {
        // Sin señal, o sesión vencida (401): se deja pendiente y se intenta más tarde.
        if (esErrorDeConexion(err) || (err instanceof ApiError && err.status === 401)) return;
        // HU-13, CA4: el servidor la rechazó → "Error", con la descripción del problema.
        await guardarOperacion({
          ...operacion,
          estado: 'ERROR',
          intentos: operacion.intentos + 1,
          error: err instanceof Error ? err.message : 'Error desconocido',
        });
        fallidas++;
      }
      avisar();
    }
  }
}

// Resumen para mostrar en pantalla.
export async function resumenCola() {
  const operaciones = await operacionesEnOrden();
  return {
    pendientes: operaciones.filter((o) => o.estado === 'PENDIENTE').length,
    errores: operaciones.filter((o) => o.estado === 'ERROR').length,
    sincronizando,
    ultimaSincronizacion,
  };
}

// HU-14: vuelve a poner en cola una operación con error y la intenta enviar de nuevo.
export async function reintentar(id: string): Promise<void> {
  const operacion = (await operacionesEnOrden()).find((o) => o.id === id);
  if (!operacion) return;
  await guardarOperacion({ ...operacion, estado: 'PENDIENTE', error: null });
  avisar();
  if (navigator.onLine) await sincronizar();
}

// Quita una operación de la cola sin enviarla (por ejemplo, un error que ya no tiene arreglo).
export async function descartar(id: string): Promise<void> {
  await borrarOperacion(id);
  avisar();
}

// Borra del historial las operaciones que ya llegaron al servidor.
export async function limpiarSincronizadas(): Promise<void> {
  for (const operacion of await operacionesEnOrden()) {
    if (operacion.estado === 'SINCRONIZADA') await borrarOperacion(operacion.id);
  }
  avisar();
}
