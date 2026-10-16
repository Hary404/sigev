import { useEffect, useState, type ReactNode } from 'react';
import { AuthContext } from './auth-context';
import { api, esErrorDeConexion, tokenStore } from '../lib/api';
import { vaciarCache } from '../lib/almacen';
import { tokenVigente, usuarioGuardado } from '../lib/sesion';
import type { Usuario } from '../types';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  // Si hay un token guardado, se valida con la API antes de mostrar la aplicación.
  const [cargando, setCargando] = useState(() => tokenStore.obtener() !== null);
  const [avisoSesion, setAvisoSesion] = useState<string | null>(null);

  useEffect(() => {
    const token = tokenStore.obtener();
    if (!token) return;

    api<Usuario>('/auth/me')
      .then((u) => {
        setUsuario(u);
        usuarioGuardado.guardar(u);
      })
      .catch((err) => {
        if (esErrorDeConexion(err)) {
          // RN-12: sin conexión se entra con la sesión anterior, solo si sigue vigente.
          const guardado = usuarioGuardado.obtener();
          if (guardado && tokenVigente(token)) {
            setUsuario(guardado);
            return;
          }
          // HU-12, CA5: la sesión venció; los datos del dispositivo NO se borran.
          setAvisoSesion(
            'Tu sesión expiró. Conéctate a internet para iniciar sesión de nuevo; la información guardada en este dispositivo se conserva.',
          );
        }
        // Token vencido o inválido
        tokenStore.borrar();
      })
      .finally(() => setCargando(false));
  }, []);

  async function iniciarSesion(correo: string, password: string) {
    const respuesta = await api<{ token: string; usuario: Usuario }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ correo, password }),
    });
    tokenStore.guardar(respuesta.token);
    usuarioGuardado.guardar(respuesta.usuario);
    setUsuario(respuesta.usuario);
    setAvisoSesion(null);
    return respuesta.usuario;
  }

  function actualizarUsuario(u: Usuario) {
    usuarioGuardado.guardar(u);
    setUsuario(u);
  }

  function cerrarSesion() {
    tokenStore.borrar();
    usuarioGuardado.borrar();
    void vaciarCache();
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ usuario, cargando, avisoSesion, iniciarSesion, cerrarSesion, actualizarUsuario }}>
      {children}
    </AuthContext.Provider>
  );
}