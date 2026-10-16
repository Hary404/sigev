import { createContext } from 'react';
import type { Usuario } from '../types';

export interface AuthContextValue {
  usuario: Usuario | null;
  cargando: boolean;
  // Mensaje para la pantalla de inicio de sesión, por ejemplo si la sesión expiró sin conexión.
  avisoSesion: string | null;
  iniciarSesion: (correo: string, password: string) => Promise<Usuario>;
  cerrarSesion: () => void;
  // Reemplaza los datos del usuario (por ejemplo, después de cambiar la contraseña).
  actualizarUsuario: (usuario: Usuario) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);