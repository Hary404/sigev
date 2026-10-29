// Diálogo de confirmación propio, en lugar de window.confirm (la ventana gris del navegador).
// Uso: if (!(await confirmar({ titulo: '¿Quitar la foto?' }))) return;
//
// Para acciones sensibles, confirmarConPassword() pide además la contraseña de quien está
// conectado y ejecuta la acción; si falla (p. ej. contraseña incorrecta) el diálogo sigue
// abierto mostrando el error para que lo intente de nuevo.

export interface SolicitudConfirmacion {
  titulo: string;
  descripcion?: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  peligro?: boolean; // acciones que borran o no se pueden deshacer: botón rojo
  // Si existe, el diálogo pide la contraseña y llama a esta función con ella.
  conPassword?: (password: string) => Promise<void>;
}

export interface EstadoConfirmacion {
  abierta: boolean;
  solicitud: SolicitudConfirmacion | null;
}

type Oyente = (estado: EstadoConfirmacion) => void;

let estado: EstadoConfirmacion = { abierta: false, solicitud: null };
let resolver: ((ok: boolean) => void) | null = null;
const oyentes = new Set<Oyente>();

function emitir() {
  oyentes.forEach((o) => o(estado));
}

export function suscribirConfirmacion(oyente: Oyente): () => void {
  oyentes.add(oyente);
  oyente(estado);
  return () => {
    oyentes.delete(oyente);
  };
}

export const obtenerConfirmacion = () => estado;

export function confirmar(solicitud: SolicitudConfirmacion): Promise<boolean> {
  resolver?.(false); // si había otra abierta, se toma como cancelada
  estado = { abierta: true, solicitud };
  emitir();
  return new Promise((resolve) => {
    resolver = resolve;
  });
}

// Pide la contraseña y ejecuta la acción. Devuelve true si se completó, false si se canceló.
export function confirmarConPassword(
  solicitud: Omit<SolicitudConfirmacion, 'conPassword'>,
  accion: (password: string) => Promise<void>,
): Promise<boolean> {
  return confirmar({ ...solicitud, conPassword: accion });
}

export function responderConfirmacion(ok: boolean) {
  resolver?.(ok);
  resolver = null;
  // Se conserva la solicitud para que el texto no desaparezca durante la animación de cierre.
  estado = { ...estado, abierta: false };
  emitir();
}
