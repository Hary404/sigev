import { createContext } from 'react';
import type { Usuario } from '../types';

export interface AuthContextValue {
  usuario: Usuario | null;
  cargando: boolean;
  // Mensaje para la pantalla de inicio de sesión, por ejemplo si la sesión expiró sin conexión.
  avisoSesion: string | null;
  iniciarSesion: (correo: string, password: string) => Promise<Usuario>;
  cerrarSesion: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);