import { NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { MENU, NOMBRE_ROL } from '../types';

export function Layout() {
  const { usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();

  function salir() {
    cerrarSesion();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-300 bg-white">
        <div className="flex items-center justify-between px-4 py-3 sm:px-6">
          <div>
            <span className="text-lg font-bold text-slate-900">SIGEV</span>
            <span className="ml-2 hidden text-sm text-slate-500 sm:inline">Gestión de visitas técnicas</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-slate-700 sm:inline">
              {usuario?.nombre} · <strong>{usuario && NOMBRE_ROL[usuario.rol]}</strong>
            </span>
            <button
              onClick={salir}
              className="rounded-md border border-slate-400 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              Cerrar sesión
            </button>
          </div>
        </div>

        {/* Menú según el rol */}
        <nav className="flex gap-1 overflow-x-auto px-4 sm:px-6" aria-label="Menú principal">
          {usuario &&
            MENU[usuario.rol].map((item) => (
              <NavLink
                key={item.ruta}
                to={item.ruta}
                className={({ isActive }) =>
                  `whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
                    isActive ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`
                }
              >
                {item.texto}
              </NavLink>
            ))}
        </nav>
      </header>

      <main className="p-4 sm:p-6">
        <Outlet />
      </main>
    </div>
  );
}