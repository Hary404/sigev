import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { RUTA_INICIO } from '../types';

export function LoginPage() {
  const { usuario, iniciarSesion } = useAuth();
  const navigate = useNavigate();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Si ya hay sesión, se envía al usuario a su página inicial.
  if (usuario) {
    return <Navigate to={RUTA_INICIO[usuario.rol]} replace />;
  }

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      const usuarioIngresado = await iniciarSesion(correo, password);
      navigate(RUTA_INICIO[usuarioIngresado.rol], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible iniciar sesión');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
        className="w-full max-w-sm rounded-xl border border-slate-300 bg-white p-6 shadow-sm"
      >
        <h1 className="text-2xl font-bold text-slate-900">SIGEV</h1>
        <p className="mb-6 text-sm text-slate-500">Gestión y seguimiento de visitas técnicas</p>

        <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="correo">
          Correo
        </label>
        <input
          id="correo"
          type="email"
          autoComplete="username"
          required
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          className="mb-4 w-full rounded-md border border-slate-400 px-3 py-2 focus:border-slate-900 focus:outline-none"
        />

        <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="password">
          Contraseña
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded-md border border-slate-400 px-3 py-2 focus:border-slate-900 focus:outline-none"
        />

        {error && (
          <p role="alert" className="mb-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={enviando}
          className="w-full rounded-md bg-slate-900 py-2.5 font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {enviando ? 'Ingresando…' : 'Iniciar sesión'}
        </button>

        <p className="mt-6 text-center text-xs text-slate-400">Prototipo académico · datos simulados</p>
      </form>
    </main>
  );
}