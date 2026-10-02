import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { NOMBRE_ROL, type Rol, type Usuario } from '../types';

interface UsuarioAdmin extends Usuario {
  activo: boolean;
  creadoEn: string;
}

const ROLES: Rol[] = ['ADMINISTRADOR', 'COORDINADOR', 'TECNICO'];

const claseInput =
  'w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none';

// Formulario para crear un usuario (HU-02, CA1).
function NuevoUsuarioForm({ onCreado, onCancelar }: { onCreado: (u: UsuarioAdmin) => void; onCancelar: () => void }) {
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [rol, setRol] = useState<Rol>('TECNICO');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Genera una contraseña temporal aleatoria de 12 caracteres.
  function generarPassword() {
    const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const valores = crypto.getRandomValues(new Uint32Array(12));
    setPassword(Array.from(valores, (v) => caracteres[v % caracteres.length]).join(''));
  }

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      const creado = await api<UsuarioAdmin>('/usuarios', {
        method: 'POST',
        body: JSON.stringify({ nombre, correo, rol, password }),
      });
      onCreado(creado);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el usuario');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void enviar();
      }}
      className="grid gap-4 rounded-xl border border-slate-300 bg-white p-5"
    >
      <h2 className="text-lg font-bold text-slate-900">Nuevo usuario</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          Nombre completo
          <input className={claseInput} required minLength={3} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          Correo
          <input type="email" className={claseInput} required value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          Rol
          <select className={claseInput} value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {NOMBRE_ROL[r]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          Contraseña temporal
          <div className="flex gap-2">
            <input className={claseInput} required minLength={8} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={generarPassword} className="shrink-0 rounded-md border border-slate-400 px-3 text-sm font-medium hover:bg-slate-100">
              Generar
            </button>
          </div>
          <span className="text-xs font-normal text-slate-500">Mínimo 8 caracteres. Compártela con la persona por un medio seguro.</span>
        </label>
      </div>

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancelar} className="rounded-md border border-slate-400 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Cancelar
        </button>
        <button type="submit" disabled={enviando} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60">
          {enviando ? 'Creando…' : 'Crear usuario'}
        </button>
      </div>
    </form>
  );
}

export function UsuariosPage() {
  const { usuario: yo } = useAuth();
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mostrarForm, setMostrarForm] = useState(false);

  useEffect(() => {
    api<UsuarioAdmin[]>('/usuarios')
      .then(setUsuarios)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar los usuarios'))
      .finally(() => setCargando(false));
  }, []);

  // Cambia el rol o el estado de un usuario (HU-02, CA3).
  async function actualizar(id: string, cambios: { rol?: Rol; activo?: boolean }) {
    setError(null);
    try {
      const actualizado = await api<UsuarioAdmin>(`/usuarios/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(cambios),
      });
      setUsuarios((lista) => lista.map((u) => (u.id === id ? actualizado : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el usuario');
    }
  }

  function agregar(nuevo: UsuarioAdmin) {
    setUsuarios((lista) => [...lista, nuevo].sort((a, b) => a.nombre.localeCompare(b.nombre)));
    setMostrarForm(false);
  }

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Usuarios</h1>
          <p className="text-sm text-slate-600">Cuentas de acceso y roles del sistema.</p>
        </div>
        {!mostrarForm && (
          <button onClick={() => setMostrarForm(true)} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
            + Nuevo usuario
          </button>
        )}
      </div>

      {mostrarForm && <NuevoUsuarioForm onCreado={agregar} onCancelar={() => setMostrarForm(false)} />}

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b-2 border-slate-300 bg-slate-50 text-slate-700">
            <tr>
              <th className="px-4 py-3 font-semibold">Nombre</th>
              <th className="px-4 py-3 font-semibold">Correo</th>
              <th className="px-4 py-3 font-semibold">Rol</th>
              <th className="px-4 py-3 font-semibold">Estado</th>
              <th className="px-4 py-3 font-semibold"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {cargando && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">Cargando usuarios…</td></tr>
            )}
            {usuarios.map((u) => {
              const esYo = u.id === yo?.id;
              return (
                <tr key={u.id} className={`border-b border-slate-200 ${u.activo ? '' : 'text-slate-400'}`}>
                  <td className="px-4 py-3 font-medium">
                    {u.nombre} {esYo && <span className="text-xs font-normal text-slate-500">(tú)</span>}
                  </td>
                  <td className="px-4 py-3">{u.correo}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Rol de ${u.nombre}`}
                      value={u.rol}
                      disabled={esYo}
                      onChange={(e) => void actualizar(u.id, { rol: e.target.value as Rol })}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 disabled:opacity-60"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>{NOMBRE_ROL[r]}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${u.activo ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!esYo && (
                      <button
                        onClick={() => void actualizar(u.id, { activo: !u.activo })}
                        className="rounded-md border border-slate-400 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {u.activo ? 'Desactivar' : 'Activar'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}