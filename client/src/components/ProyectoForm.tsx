import { useState } from 'react';
import { api } from '../lib/api';
import { NOMBRE_ESTADO_PROYECTO, type EstadoProyecto, type Proyecto } from '../types';

const DEPARTAMENTOS = [
  'Amazonas', 'Antioquia', 'Arauca', 'Archipiélago de San Andrés', 'Atlántico', 'Bogotá D.C.', 'Bolívar',
  'Boyacá', 'Caldas', 'Caquetá', 'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía',
  'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander', 'Putumayo', 'Quindío',
  'Risaralda', 'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada',
];

const ESTADOS = Object.keys(NOMBRE_ESTADO_PROYECTO) as EstadoProyecto[];

const claseInput =
  'w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none';
const claseLabel = 'grid gap-1 text-sm font-semibold text-slate-700';

// Convierte el texto de una coordenada en número, o null si está vacía.
function aNumero(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');
  return limpio === '' ? null : Number(limpio);
}

interface Props {
  proyecto?: Proyecto;
  onGuardado: (proyecto: Proyecto) => void;
  onCancelar: () => void;
}

export function ProyectoForm({ proyecto, onGuardado, onCancelar }: Props) {
  const [codigo, setCodigo] = useState(proyecto?.codigo ?? '');
  const [nombre, setNombre] = useState(proyecto?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(proyecto?.descripcion ?? '');
  const [departamento, setDepartamento] = useState(proyecto?.departamento ?? '');
  const [municipio, setMunicipio] = useState(proyecto?.municipio ?? '');
  const [latitud, setLatitud] = useState(proyecto?.latitud?.toString() ?? '');
  const [longitud, setLongitud] = useState(proyecto?.longitud?.toString() ?? '');
  const [estado, setEstado] = useState<EstadoProyecto>(proyecto?.estado ?? 'EN_EJECUCION');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    setError(null);
    const lat = aNumero(latitud);
    const lon = aNumero(longitud);
    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      setError('Las coordenadas deben ser números, por ejemplo 5.7106 y -77.2706.');
      return;
    }

    setEnviando(true);
    try {
      const cuerpo = JSON.stringify({
        codigo,
        nombre,
        descripcion: descripcion.trim() || null,
        departamento,
        municipio,
        latitud: lat,
        longitud: lon,
        estado,
      });
      const guardado = proyecto
        ? await api<Proyecto>(`/proyectos/${proyecto.id}`, { method: 'PATCH', body: cuerpo })
        : await api<Proyecto>('/proyectos', { method: 'POST', body: cuerpo });
      onGuardado(guardado);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el proyecto');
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
      <h2 className="text-lg font-bold text-slate-900">
        {proyecto ? `Editar ${proyecto.codigo}` : 'Nuevo proyecto de referencia'}
      </h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={claseLabel}>
          Código
          <input className={claseInput} required placeholder="PRY-040" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
        </label>
        <label className={claseLabel}>
          Estado
          <select className={claseInput} value={estado} onChange={(e) => setEstado(e.target.value as EstadoProyecto)}>
            {ESTADOS.map((e) => (
              <option key={e} value={e}>{NOMBRE_ESTADO_PROYECTO[e]}</option>
            ))}
          </select>
        </label>
        <label className={`${claseLabel} sm:col-span-2`}>
          Nombre
          <input className={claseInput} required minLength={3} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <label className={claseLabel}>
          Departamento
          <input className={claseInput} required list="departamentos" value={departamento} onChange={(e) => setDepartamento(e.target.value)} />
          <datalist id="departamentos">
            {DEPARTAMENTOS.map((d) => <option key={d} value={d} />)}
          </datalist>
        </label>
        <label className={claseLabel}>
          Municipio
          <input className={claseInput} required value={municipio} onChange={(e) => setMunicipio(e.target.value)} />
        </label>
        <label className={claseLabel}>
          Latitud <span className="font-normal text-slate-500">(opcional)</span>
          <input className={claseInput} inputMode="decimal" placeholder="5.7106" value={latitud} onChange={(e) => setLatitud(e.target.value)} />
        </label>
        <label className={claseLabel}>
          Longitud <span className="font-normal text-slate-500">(opcional)</span>
          <input className={claseInput} inputMode="decimal" placeholder="-77.2706" value={longitud} onChange={(e) => setLongitud(e.target.value)} />
        </label>
        <label className={`${claseLabel} sm:col-span-2`}>
          Descripción <span className="font-normal text-slate-500">(opcional)</span>
          <textarea className={`${claseInput} min-h-20`} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </label>
      </div>

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancelar} className="rounded-md border border-slate-400 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Cancelar
        </button>
        <button type="submit" disabled={enviando} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60">
          {enviando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  );
}