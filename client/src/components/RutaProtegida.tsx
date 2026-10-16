import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { RUTA_INICIO, type Rol } from '../types';

// Muestra las rutas internas solo si hay sesión y, si se indican roles, si el rol está permitido.
export function RutaProtegida({ roles }: { roles?: Rol[] }) {
  const { usuario, cargando } = useAuth();
  const { pathname } = useLocation();

  if (cargando) {
    return <p className="p-8 text-muted-foreground">Cargando…</p>;
  }
  if (!usuario) {
    return <Navigate to="/login" replace />;
  }
  // Con una contraseña temporal, lo único que se puede hacer es cambiarla.
  if (usuario.debeCambiarPassword && pathname !== '/cambiar-password') {
    return <Navigate to="/cambiar-password" replace />;
  }
  if (roles && !roles.includes(usuario.rol)) {
    return <Navigate to={RUTA_INICIO[usuario.rol]} replace />;
  }

  return <Outlet />;
}