import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { formatoFecha } from '../lib/fechas';
import { VisitaForm } from '../components/VisitaForm';
import {
  NOMBRE_ESTADO_VISITA,
  NOMBRE_TIPO_VISITA,
  type EstadoVisita,
  type TecnicoOpcion,
  type VisitaResumen,
} from '../types';

const COLOR_ESTADO: Record<EstadoVisita, string> = {
  PROGRAMADA: 'border border-slate-400 text-slate-700',
  EN_CURSO: 'bg-amber-100 text-amber-800',
  PENDIENTE_SINCRONIZACION: 'border border-dashed border-slate-500 text-slate-600',
  REGISTRADA: 'bg-slate-800 text-white',
  REVISADA: 'bg-emerald-100 text-emerald-800',
};

const ESTADOS = Object.keys(NOMBRE_ESTADO_VISITA) as EstadoVisita[];

// Ordena por fecha y, en la misma fecha, por código.
const ordenar = (lista: VisitaResumen[]) =>
  [...lista].sort((a, b) => a.fechaProgramada.localeCompare(b.fechaProgramada) || a.codigo.localeCompare(b.codigo));

const claseFiltro = 'rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none';

export function VisitasPage() {
  const [visitas, setVisitas] = useState<VisitaResumen[]>([]);
  const [tecnicos, setTecnicos] = useState<TecnicoOpcion[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<EstadoVisita | ''>('');
  const [filtroTecnico, setFiltroTecnico] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // null: sin formulario · 'nueva': programar · VisitaResumen: reprogramar esa visita
  const [formulario, setFormulario] = useState<VisitaResumen | 'nueva' | null>(null);

  // Técnicos para el filtro (se cargan una sola vez).
  useEffect(() => {
    api<TecnicoOpcion[]>('/visitas/tecnicos').then(setTecnicos).catch(() => setTecnicos([]));
  }, []);

  // Visitas según los filtros elegidos.
  useEffect(() => {
    const params = new URLSearchParams();
    if (filtroEstado) params.set('estado', filtroEstado);
    if (filtroTecnico) params.set('tecnicoId', filtroTecnico);

    api<VisitaResumen[]>(`/visitas?${params.toString()}`)
      .then((lista) => {
        setVisitas(lista);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar las visitas'))
      .finally(() => setCargando(false));
  }, [filtroEstado, filtroTecnico]);

  function guardada(v: VisitaResumen) {
    setVisitas((lista) => ordenar(lista.some((x) => x.id === v.id) ? lista.map((x) => (x.id === v.id ? v : x)) : [...lista, v]));
    setFormulario(null);
  }

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Visitas técnicas</h1>
          <p className="text-sm text-slate-600">Programación y estado de las visitas a los proyectos.</p>
        </div>
        {formulario === null && (
          <button onClick={() => setFormulario('nueva')} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
            + Programar visita
          </button>
        )}
      </div>

      {formulario !== null && (
        <VisitaForm
          key={formulario === 'nueva' ? 'nueva' : formulario.id}
          visita={formulario === 'nueva' ? undefined : formulario}
          onGuardado={guardada}
          onCancelar={() => setFormulario(null)}
        />
      )}

      <div className="flex flex-wrap gap-3">
        <select aria-label="Filtrar por estado" className={claseFiltro} value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value as EstadoVisita | '')}>
          <option value="">Todos los estados</option>
          {ESTADOS.map((e) => (
            <option key={e} value={e}>{NOMBRE_ESTADO_VISITA[e]}</option>
          ))}
        </select>
        <select aria-label="Filtrar por técnico" className={claseFiltro} value={filtroTecnico} onChange={(e) => setFiltroTecnico(e.target.value)}>
          <option value="">Todos los técnicos</option>
          {tecnicos.map((t) => (
            <option key={t.id} value={t.id}>{t.nombre}</option>
          ))}
        </select>
      </div>

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b-2 border-slate-300 bg-slate-50 text-slate-700">
            <tr>
              <th className="px-4 py-3 font-semibold">Código</th>
              <th className="px-4 py-3 font-semibold">Fecha</th>
              <th className="px-4 py-3 font-semibold">Proyecto</th>
              <th className="px-4 py-3 font-semibold">Técnico</th>
              <th className="px-4 py-3 font-semibold">Tipo</th>
              <th className="px-4 py-3 font-semibold">Estado</th>
              <th className="px-4 py-3"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {cargando && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">Cargando visitas…</td></tr>
            )}
            {!cargando && visitas.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">No hay visitas con estos filtros.</td></tr>
            )}
            {visitas.map((v) => (
              <tr key={v.id} className="border-b border-slate-200">
                <td className="whitespace-nowrap px-4 py-3 font-semibold">{v.codigo}</td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatoFecha(v.fechaProgramada)}</td>
                <td className="px-4 py-3">
                  <span className="font-medium">{v.proyecto.codigo}</span>
                  <span className="block text-xs text-slate-500">{v.proyecto.municipio}, {v.proyecto.departamento}</span>
                </td>
                <td className="px-4 py-3">{v.tecnico.nombre}</td>
                <td className="px-4 py-3">{NOMBRE_TIPO_VISITA[v.tipo]}</td>
                <td className="px-4 py-3">
                  <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLOR_ESTADO[v.estado]}`}>
                    {NOMBRE_ESTADO_VISITA[v.estado]}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {v.estado === 'PROGRAMADA' && (
                    <button
                      onClick={() => setFormulario(v)}
                      className="whitespace-nowrap rounded-md border border-slate-400 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Reprogramar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}