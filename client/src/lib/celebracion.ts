// Celebración breve al finalizar una visita: marca de verificación y confeti.

export interface Celebracion {
  id: number;
  titulo: string;
  detalle?: string;
}

type Oyente = (c: Celebracion | null) => void;

let actual: Celebracion | null = null;
let siguiente = 1;
let temporizador: ReturnType<typeof setTimeout> | undefined;
const oyentes = new Set<Oyente>();

function emitir() {
  oyentes.forEach((o) => o(actual));
}

export function suscribirCelebracion(oyente: Oyente): () => void {
  oyentes.add(oyente);
  oyente(actual);
  return () => {
    oyentes.delete(oyente);
  };
}

export const obtenerCelebracion = () => actual;

export function cerrarCelebracion() {
  clearTimeout(temporizador);
  actual = null;
  emitir();
}

export function celebrar(titulo: string, detalle?: string) {
  clearTimeout(temporizador);
  actual = { id: siguiente++, titulo, detalle };
  emitir();
  temporizador = setTimeout(cerrarCelebracion, 2200);
}
