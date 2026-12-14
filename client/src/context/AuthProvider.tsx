import { useEffect, useState, type ReactNode } from 'react';
import { AuthContext } from './auth-context';
import { CLAVE_TOKEN, api, esErrorDeConexion, tokenStore } from '../lib/api';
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

  // Todas las pestañas del navegador comparten la sesión guardada. Si en otra pestaña se inicia
  // sesión con otra cuenta (o se cierra la sesión), esta pestaña se recarga para no mostrar la
  // interfaz de un usuario mientras las peticiones salen con el token de otro.
  useEffect(() => {
    function alCambiarSesion(e: StorageEvent) {
      if (e.key === CLAVE_TOKEN || e.key === null) window.location.reload();
    }
    window.addEventListener('storage', alCambiarSesion);
    return () => window.removeEventListener('storage', alCambiarSesion);
  }, []);

  async function iniciarSesion(correo: string, password: string) {
    const respuesta = await api<{ token: string; usuario: Usuario }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ correo, password }),
    });
    // Si entra una cuenta distinta a la anterior, se borran las copias descargadas por esa otra
    // cuenta (la cola de registros pendientes no se toca).
    const anterior = usuarioGuardado.obtener();
    if (anterior && anterior.id !== respuesta.usuario.id) await vaciarCache().catch(() => undefined);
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