import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { ProyectoForm } from '../components/ProyectoForm';
import { NOMBRE_ESTADO_PROYECTO, type EstadoProyecto, type Proyecto } from '../types';

const COLOR_ESTADO: Record<EstadoProyecto, string> = {
  PLANIFICADO: 'bg-sky-100 text-sky-800',
  EN_EJECUCION: 'bg-emerald-100 text-emerald-800',
  SUSPENDIDO: 'bg-amber-100 text-amber-800',
  FINALIZADO: 'bg-slate-200 text-slate-600',
};

export function ProyectosPage() {
  const { usuario } = useAuth();
  const puedeEditar = usuario?.rol === 'COORDINADOR'; // Tabla 3: solo el coordinador crea y edita

  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // null: sin formulario · 'nuevo': crear · Proyecto: editar ese proyecto
  const [formulario, setFormulario] = useState<Proyecto | 'nuevo' | null>(null);

  // Busca en la API 300 ms después de que el usuario deja de escribir (HU-04).
  useEffect(() => {
    const espera = setTimeout(() => {
      const q = busqueda.trim();
      api<Proyecto[]>(`/proyectos${q ? `?q=${encodeURIComponent(q)}` : ''}`)
        .then((lista) => {
          setProyectos(lista);
          setError(null);
        })
        .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar los proyectos'))
        .finally(() => setCargando(false));
    }, 300);
    return () => clearTimeout(espera);
  }, [busqueda]);

  function guardado(p: Proyecto) {
    setProyectos((lista) => {
      const existe = lista.find((x) => x.id === p.id);
      const conConteo = { ...p, _count: existe?._count ?? { visitas: 0 } };
      const nueva = existe ? lista.map((x) => (x.id === p.id ? conConteo : x)) : [...lista, conConteo];
      return nueva.sort((a, b) => a.codigo.localeCompare(b.codigo));
    });
    setFormulario(null);
  }

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Proyectos de referencia</h1>
          <p className="text-sm text-slate-600">Proyectos energéticos sobre los que se programan las visitas.</p>
        </div>
        {puedeEditar && formulario === null && (
          <button onClick={() => setFormulario('nuevo')} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
            + Nuevo proyecto
          </button>
        )}
      </div>

      {formulario !== null && (
        <ProyectoForm
          key={formulario === 'nuevo' ? 'nuevo' : formulario.id}
          proyecto={formulario === 'nuevo' ? undefined : formulario}
          onGuardado={guardado}
          onCancelar={() => setFormulario(null)}
        />
      )}

      <input
        type="search"
        aria-label="Buscar proyectos"
        placeholder="Buscar por código, nombre, municipio o departamento"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        className="w-full max-w-md rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
      />

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b-2 border-slate-300 bg-slate-50 text-slate-700">
            <tr>
              <th className="px-4 py-3 font-semibold">Código</th>
              <th className="px-4 py-3 font-semibold">Nombre</th>
              <th className="px-4 py-3 font-semibold">Ubicación</th>
              <th className="px-4 py-3 font-semibold">Estado</th>
              <th className="px-4 py-3 text-right font-semibold">Visitas</th>
              {puedeEditar && <th className="px-4 py-3"><span className="sr-only">Acciones</span></th>}
            </tr>
          </thead>
          <tbody>
            {cargando && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">Cargando proyectos…</td></tr>
            )}
            {!cargando && proyectos.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                  {busqueda.trim() ? `No se encontraron proyectos con «${busqueda.trim()}».` : 'Aún no hay proyectos registrados.'}
                </td>
              </tr>
            )}
            {proyectos.map((p) => (
              <tr key={p.id} className="border-b border-slate-200">
                <td className="whitespace-nowrap px-4 py-3 font-semibold">{p.codigo}</td>
                <td className="px-4 py-3">{p.nombre}</td>
                <td className="px-4 py-3">{p.municipio}, {p.departamento}</td>
                <td className="px-4 py-3">
                  <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLOR_ESTADO[p.estado]}`}>
                    {NOMBRE_ESTADO_PROYECTO[p.estado]}
                  </span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{p._count?.visitas ?? 0}</td>
                {puedeEditar && (
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setFormulario(p)}
                      className="rounded-md border border-slate-400 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Editar
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}