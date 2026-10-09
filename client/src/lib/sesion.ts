import type { Usuario } from '@/types';

const CLAVE_USUARIO = 'sigev.usuario';

// Copia del usuario que inició sesión, para poder entrar sin conexión (RN-12).
export const usuarioGuardado = {
  obtener(): Usuario | null {
    try {
      const texto = localStorage.getItem(CLAVE_USUARIO);
      return texto ? (JSON.parse(texto) as Usuario) : null;
    } catch {
      return null;
    }
  },
  guardar: (usuario: Usuario) => localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario)),
  borrar: () => localStorage.removeItem(CLAVE_USUARIO),
};

// Lee la fecha de vencimiento ("exp") que viene dentro del token JWT.
export function tokenVigente(token: string): boolean {
  try {
    const parteCentral = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const datos = JSON.parse(atob(parteCentral)) as { exp?: number };
    return typeof datos.exp === 'number' && datos.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}