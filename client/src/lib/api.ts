export const CLAVE_TOKEN = 'sigev.token';

// Guarda el token en el navegador para mantener la sesión al recargar la página.
export const tokenStore = {
  obtener: () => localStorage.getItem(CLAVE_TOKEN),
  guardar: (token: string) => localStorage.setItem(CLAVE_TOKEN, token),
  borrar: () => localStorage.removeItem(CLAVE_TOKEN),
};

const MENSAJE_SIN_CONEXION = 'No hay conexión con el servidor. Revisa tu conexión a internet.';
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Hace una petición a la API agregando el token y devuelve la respuesta en JSON.
export async function api<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const headers = new Headers(opciones.headers);
  const token = tokenStore.obtener();

  if (opciones.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let respuesta: Response;
  try {
    respuesta = await fetch(`/api${ruta}`, { ...opciones, headers });
  } catch {
    // fetch solo falla así cuando no hay red o el servidor no responde (código 0 = sin conexión)
    throw new ApiError(0, MENSAJE_SIN_CONEXION);
  }
  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new ApiError(respuesta.status, datos?.error ?? 'No fue posible comunicarse con el servidor');
  }

  return datos as T;
}

// Descarga un archivo protegido (por ejemplo, una foto de evidencia) enviando el token.
// Las etiquetas <img> no pueden enviar el token, por eso se descarga aquí y se muestra con una URL local.
export async function apiBlob(ruta: string): Promise<Blob> {
  const token = tokenStore.obtener();
  const respuesta = await fetch(`/api${ruta}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!respuesta.ok) {
    throw new ApiError(respuesta.status, 'No se pudo cargar el archivo');
  }
  return respuesta.blob();
}

// true si el error se debe a falta de conexión (y no a una respuesta de error del servidor).
export function esErrorDeConexion(err: unknown): boolean {
  return err instanceof ApiError && err.status === 0;
}