import { useEffect, useState, type ReactNode } from 'react';
import { AuthContext } from './auth-context';
import { api, tokenStore } from '../lib/api';
import type { Usuario } from '../types';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  // Si hay un token guardado, se valida con la API antes de mostrar la aplicación.
  const [cargando, setCargando] = useState(() => tokenStore.obtener() !== null);

  useEffect(() => {
    if (!tokenStore.obtener()) return;

    api<Usuario>('/auth/me')
      .then(setUsuario)
      .catch(() => tokenStore.borrar()) // token vencido o inválido
      .finally(() => setCargando(false));
  }, []);

  async function iniciarSesion(correo: string, password: string) {
    const respuesta = await api<{ token: string; usuario: Usuario }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ correo, password }),
    });
    tokenStore.guardar(respuesta.token);
    setUsuario(respuesta.usuario);
    return respuesta.usuario;
  }

  function cerrarSesion() {
    tokenStore.borrar();
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ usuario, cargando, iniciarSesion, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  );
}