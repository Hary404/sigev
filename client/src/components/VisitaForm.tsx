import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { hoyLocal } from '../lib/fechas';
import {
  NOMBRE_TIPO_VISITA,
  type Proyecto,
  type TecnicoOpcion,
  type TipoVisita,
  type VisitaResumen,
} from '../types';

const TIPOS = Object.keys(NOMBRE_TIPO_VISITA) as TipoVisita[];

const claseInput =
  'w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none disabled:bg-slate-100';
const claseLabel = 'grid gap-1 text-sm font-semibold text-slate-700';

interface Props {
  visita?: VisitaResumen; // si llega, se reprograma; si no, se programa una nueva
  onGuardado: (visita: VisitaResumen) => void;
  onCancelar: () => void;
}

export function VisitaForm({ visita, onGuardado, onCancelar }: Props) {
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [tecnicos, setTecnicos] = useState<TecnicoOpcion[]>([]);

  const [proyectoId, setProyectoId] = useState(visita?.proyecto.id ?? '');
  const [tecnicoId, setTecnicoId] = useState(visita?.tecnico.id ?? '');
  const [tipo, setTipo] = useState<TipoVisita>(visita?.tipo ?? 'SEGUIMIENTO_OBRA');
  const [fecha, setFecha] = useState(visita?.fechaProgramada.slice(0, 10) ?? '');
  const [objetivo, setObjetivo] = useState(visita?.objetivo ?? '');
  const [instrucciones, setInstrucciones] = useState(visita?.instrucciones ?? '');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Carga los proyectos (sin los finalizados) y los técnicos activos para las listas.
  const proyectoActual = visita?.proyecto.id;
  useEffect(() => {
    Promise.all([api<Proyecto[]>('/proyectos'), api<TecnicoOpcion[]>('/visitas/tecnicos')])
      .then(([listaProyectos, listaTecnicos]) => {
        setProyectos(listaProyectos.filter((p) => p.estado !== 'FINALIZADO' || p.id === proyectoActual));
        setTecnicos(listaTecnicos);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar las opciones'));
  }, [proyectoActual]);

  const proyecto = proyectos.find((p) => p.id === proyectoId);

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      const datos = {
        tecnicoId,
        tipo,
        fechaProgramada: fecha,
        objetivo,
        instrucciones: instrucciones.trim() || null,
      };
      const guardada = visita
        ? await api<VisitaResumen>(`/visitas/${visita.id}`, { method: 'PATCH', body: JSON.stringify(datos) })
        : await api<VisitaResumen>('/visitas', { method: 'POST', body: JSON.stringify({ ...datos, proyectoId }) });
      onGuardado(guardada);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la visita');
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
      <div>
        <h2 className="text-lg font-bold text-slate-900">
          {visita ? `Reprogramar ${visita.codigo}` : 'Programar visita técnica'}
        </h2>
        <p className="text-sm text-slate-500">Todos los campos son obligatorios, excepto las instrucciones.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`${claseLabel} sm:col-span-2`}>
          Proyecto de referencia
          <select
            className={claseInput}
            required
            disabled={!!visita}
            value={proyectoId}
            onChange={(e) => setProyectoId(e.target.value)}
          >
            <option value="">Selecciona un proyecto…</option>
            {proyectos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.codigo} · {p.nombre} – {p.municipio} ({p.departamento})
              </option>
            ))}
          </select>
          {visita && <span className="text-xs font-normal text-slate-500">El proyecto no se puede cambiar al reprogramar.</span>}
          {proyecto && !visita && (
            <span className="text-xs font-normal text-slate-500">
              {proyecto._count?.visitas ?? 0} visita(s) anteriores en este proyecto.
            </span>
          )}
        </label>

        <label className={claseLabel}>
          Tipo de visita
          <select className={claseInput} value={tipo} onChange={(e) => setTipo(e.target.value as TipoVisita)}>
            {TIPOS.map((t) => (
              <option key={t} value={t}>{NOMBRE_TIPO_VISITA[t]}</option>
            ))}
          </select>
        </label>

        <label className={claseLabel}>
          Fecha programada
          <input type="date" className={claseInput} required min={hoyLocal()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>

        <label className={`${claseLabel} sm:col-span-2`}>
          Técnico asignado
          <select className={claseInput} required value={tecnicoId} onChange={(e) => setTecnicoId(e.target.value)}>
            <option value="">Selecciona un técnico…</option>
            {tecnicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre} — {t.visitasPendientes} visita(s) pendiente(s)
              </option>
            ))}
          </select>
        </label>

        <label className={`${claseLabel} sm:col-span-2`}>
          Objetivo de la visita
          <textarea
            className={`${claseInput} min-h-20`}
            required
            minLength={10}
            value={objetivo}
            onChange={(e) => setObjetivo(e.target.value)}
            placeholder="Ej.: Verificar el avance de la instalación de paneles y el estado del banco de baterías."
          />
        </label>

        <label className={`${claseLabel} sm:col-span-2`}>
          Instrucciones para el técnico <span className="font-normal text-slate-500">(opcional)</span>
          <textarea className={`${claseInput} min-h-20`} value={instrucciones} onChange={(e) => setInstrucciones(e.target.value)} />
        </label>
      </div>

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancelar} className="rounded-md border border-slate-400 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Cancelar
        </button>
        <button type="submit" disabled={enviando} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60">
          {enviando ? 'Guardando…' : visita ? 'Guardar cambios' : 'Programar visita'}
        </button>
      </div>
    </form>
  );
}