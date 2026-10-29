// Avisos flotantes (toasts): confirman lo que pasó en una esquina y se cierran solos.
// Se pueden lanzar desde cualquier parte: avisar.exito('Proyecto creado').

export type TipoAviso = 'exito' | 'error' | 'info';

export interface Aviso {
  id: number;
  tipo: TipoAviso;
  titulo: string;
  detalle?: string;
  saliendo: boolean; // true durante la animación de salida
  duracion: number;
}

type Oyente = (avisos: Aviso[]) => void;

const MAXIMO = 3;
let avisos: Aviso[] = [];
let siguiente = 1;
const oyentes = new Set<Oyente>();

function emitir() {
  oyentes.forEach((o) => o(avisos));
}

export function suscribirAvisos(oyente: Oyente): () => void {
  oyentes.add(oyente);
  oyente(avisos);
  return () => {
    oyentes.delete(oyente);
  };
}

export const obtenerAvisos = () => avisos;

export function cerrarAviso(id: number) {
  if (!avisos.some((a) => a.id === id && !a.saliendo)) return;
  avisos = avisos.map((a) => (a.id === id ? { ...a, saliendo: true } : a));
  emitir();
  setTimeout(() => {
    avisos = avisos.filter((a) => a.id !== id);
    emitir();
  }, 200);
}

function mostrar(tipo: TipoAviso, titulo: string, detalle?: string) {
  const id = siguiente++;
  const duracion = tipo === 'error' ? 6000 : 4000;
  avisos = [...avisos, { id, tipo, titulo, detalle, saliendo: false, duracion }].slice(-MAXIMO);
  emitir();
  setTimeout(() => cerrarAviso(id), duracion);
}

export const avisar = {
  exito: (titulo: string, detalle?: string) => mostrar('exito', titulo, detalle),
  error: (titulo: string, detalle?: string) => mostrar('error', titulo, detalle),
  info: (titulo: string, detalle?: string) => mostrar('info', titulo, detalle),
};

// Para lo que se registra en campo: sin señal, avisa que quedó en el dispositivo (HU-12).
export function avisarRegistro(titulo: string, detalle?: string) {
  if (navigator.onLine) avisar.exito(titulo, detalle);
  else avisar.info(titulo, 'Quedó guardado en este dispositivo y se enviará cuando vuelva la señal.');
}
