import { Outlet, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { NOMBRE_ROL } from '../types';

export function Layout() {
  const { usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();

  function salir() {
    cerrarSesion();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex items-center justify-between border-b border-slate-300 bg-white px-4 py-3 sm:px-6">
        <div>
          <span className="text-lg font-bold text-slate-900">SIGEV</span>
          <span className="ml-2 hidden text-sm text-slate-500 sm:inline">Gestión de visitas técnicas</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-700">
            {usuario?.nombre} · <strong>{usuario && NOMBRE_ROL[usuario.rol]}</strong>
          </span>
          <button
            onClick={salir}
            className="rounded-md border border-slate-400 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
          >
            Cerrar sesión
          </button>
        </div>
      </header>
      <main className="p-4 sm:p-6">
        <Outlet />
      </main>
    </div>
  );
}