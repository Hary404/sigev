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
  'w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none disabled:bg-slate-100';
const claseLabel = 'grid gap-1 text-sm font-semibold text-slate-700';

interface FormProps {
  usuario?: UsuarioAdmin; // si llega, se edita; si no, se crea
  esYo: boolean;
  onGuardado: (u: UsuarioAdmin) => void;
  onCancelar: () => void;
}

// Formulario para crear (HU-02, CA1) o editar (HU-02) un usuario.
function UsuarioForm({ usuario, esYo, onGuardado, onCancelar }: FormProps) {
  const [nombre, setNombre] = useState(usuario?.nombre ?? '');
  const [correo, setCorreo] = useState(usuario?.correo ?? '');
  const [rol, setRol] = useState<Rol>(usuario?.rol ?? 'TECNICO');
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
      const guardado = usuario
        ? await api<UsuarioAdmin>(`/usuarios/${usuario.id}`, {
            method: 'PATCH',
            // La contraseña solo se envía si se escribió una nueva.
            body: JSON.stringify({ nombre, correo, rol, ...(password ? { password } : {}) }),
          })
        : await api<UsuarioAdmin>('/usuarios', {
            method: 'POST',
            body: JSON.stringify({ nombre, correo, rol, password }),
          });
      onGuardado(guardado);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el usuario');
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
      <h2 className="text-lg font-bold text-slate-900">{usuario ? `Editar a ${usuario.nombre}` : 'Nuevo usuario'}</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={claseLabel}>
          Nombre completo
          <input className={claseInput} required minLength={3} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <label className={claseLabel}>
          Correo
          <input type="email" className={claseInput} required value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </label>
        <label className={claseLabel}>
          Rol
          <select className={claseInput} value={rol} disabled={esYo} onChange={(e) => setRol(e.target.value as Rol)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>{NOMBRE_ROL[r]}</option>
            ))}
          </select>
          {esYo && <span className="text-xs font-normal text-slate-500">No puedes cambiar tu propio rol.</span>}
        </label>
        <label className={claseLabel}>
          {usuario ? 'Nueva contraseña' : 'Contraseña temporal'}
          <div className="flex gap-2">
            <input
              className={claseInput}
              required={!usuario}
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" onClick={generarPassword} className="shrink-0 rounded-md border border-slate-400 px-3 text-sm font-medium hover:bg-slate-100">
              Generar
            </button>
          </div>
          <span className="text-xs font-normal text-slate-500">
            {usuario ? 'Déjala vacía para no cambiarla.' : 'Mínimo 8 caracteres. Compártela con la persona por un medio seguro.'}
          </span>
        </label>
      </div>

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancelar} className="rounded-md border border-slate-400 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Cancelar
        </button>
        <button type="submit" disabled={enviando} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60">
          {enviando ? 'Guardando…' : usuario ? 'Guardar cambios' : 'Crear usuario'}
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
  // null: sin formulario · 'nuevo': crear · UsuarioAdmin: editar ese usuario
  const [formulario, setFormulario] = useState<UsuarioAdmin | 'nuevo' | null>(null);

  useEffect(() => {
    api<UsuarioAdmin[]>('/usuarios')
      .then(setUsuarios)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar los usuarios'))
      .finally(() => setCargando(false));
  }, []);

  // Activa o desactiva una cuenta (HU-02, CA3).
  async function cambiarEstado(u: UsuarioAdmin) {
    setError(null);
    try {
      const actualizado = await api<UsuarioAdmin>(`/usuarios/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !u.activo }),
      });
      guardado(actualizado, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el usuario');
    }
  }

  function guardado(u: UsuarioAdmin, cerrarFormulario = true) {
    setUsuarios((lista) => {
      const nueva = lista.some((x) => x.id === u.id) ? lista.map((x) => (x.id === u.id ? u : x)) : [...lista, u];
      return nueva.sort((a, b) => a.nombre.localeCompare(b.nombre));
    });
    if (cerrarFormulario) setFormulario(null);
  }

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Usuarios</h1>
          <p className="text-sm text-slate-600">Cuentas de acceso y roles del sistema.</p>
        </div>
        {formulario === null && (
          <button onClick={() => setFormulario('nuevo')} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
            + Nuevo usuario
          </button>
        )}
      </div>

      {formulario !== null && (
        <UsuarioForm
          key={formulario === 'nuevo' ? 'nuevo' : formulario.id}
          usuario={formulario === 'nuevo' ? undefined : formulario}
          esYo={formulario !== 'nuevo' && formulario.id === yo?.id}
          onGuardado={guardado}
          onCancelar={() => setFormulario(null)}
        />
      )}

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b-2 border-slate-300 bg-slate-50 text-slate-700">
            <tr>
              <th className="px-4 py-3 font-semibold">Nombre</th>
              <th className="px-4 py-3 font-semibold">Correo</th>
              <th className="px-4 py-3 font-semibold">Rol</th>
              <th className="px-4 py-3 font-semibold">Estado</th>
              <th className="px-4 py-3"><span className="sr-only">Acciones</span></th>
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
                  <td className="px-4 py-3">{NOMBRE_ROL[u.rol]}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${u.activo ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setFormulario(u)}
                        className="rounded-md border border-slate-400 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Editar
                      </button>
                      {!esYo && (
                        <button
                          onClick={() => void cambiarEstado(u)}
                          className="rounded-md border border-slate-400 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {u.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      )}
                    </div>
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