import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CalendarClock, CalendarDays, FilterX, List, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CalendarioVisitas } from '@/components/CalendarioVisitas';
import { Campo } from '@/components/Campo';
import { EstadoBadge } from '@/components/EstadoBadge';
import { FilaMensaje } from '@/components/FilaMensaje';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { SelectNativo } from '@/components/SelectNativo';
import { VisitaForm } from '@/components/VisitaForm';
import { api } from '@/lib/api';
import { TONO_ESTADO_VISITA } from '@/lib/estados';
import { formatoFecha } from '@/lib/fechas';
import { cn } from '@/lib/utils';
import {
  NOMBRE_ESTADO_VISITA,
  NOMBRE_TIPO_VISITA,
  type EstadoVisita,
  type Proyecto,
  type TecnicoOpcion,
  type VisitaResumen,
} from '@/types';

const ESTADOS = Object.keys(NOMBRE_ESTADO_VISITA) as EstadoVisita[];

// Ordena por fecha y, en la misma fecha, por código.
const ordenar = (lista: VisitaResumen[]) =>
  [...lista].sort((a, b) => a.fechaProgramada.localeCompare(b.fechaProgramada) || a.codigo.localeCompare(b.codigo));

export function VisitasPage() {
  const [visitas, setVisitas] = useState<VisitaResumen[]>([]);
  const [tecnicos, setTecnicos] = useState<TecnicoOpcion[]>([]);
  const [parametros] = useSearchParams();
  const [filtroEstado, setFiltroEstado] = useState<EstadoVisita | ''>(() => {
    const estado = parametros.get('estado') as EstadoVisita | null;
    return estado && estado in NOMBRE_ESTADO_VISITA ? estado : '';
  });
  const [filtroTecnico, setFiltroTecnico] = useState('');
  // Filtros de la HU-17: territorio (departamento) y rango de fechas
  const [departamentos, setDepartamentos] = useState<string[]>([]);
  const [filtroDepartamento, setFiltroDepartamento] = useState('');
  const [filtroDesde, setFiltroDesde] = useState('');
  const [filtroHasta, setFiltroHasta] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // null: sin formulario · 'nueva': programar · VisitaResumen: reprogramar esa visita
  const [formulario, setFormulario] = useState<VisitaResumen | 'nueva' | null>(null);
  // Cómo se muestran las visitas: tabla (por defecto) o calendario del mes.
  const [vista, setVista] = useState<'lista' | 'calendario'>('lista');

  // Técnicos para el filtro (se cargan una sola vez).
  useEffect(() => {
    api<TecnicoOpcion[]>('/visitas/tecnicos').then(setTecnicos).catch(() => setTecnicos([]));
    // Departamentos que tienen proyectos, sin repetir y en orden alfabético.
    api<Proyecto[]>('/proyectos')
      .then((lista) => setDepartamentos([...new Set(lista.map((p) => p.departamento))].sort()))
      .catch(() => setDepartamentos([]));
  }, []);

  // Visitas según los filtros elegidos.
  useEffect(() => {
    const params = new URLSearchParams();
    if (filtroEstado) params.set('estado', filtroEstado);
    if (filtroTecnico) params.set('tecnicoId', filtroTecnico);
    if (filtroDepartamento) params.set('departamento', filtroDepartamento);
    if (filtroDesde) params.set('desde', filtroDesde);
    if (filtroHasta) params.set('hasta', filtroHasta);

    api<VisitaResumen[]>(`/visitas?${params.toString()}`)
      .then((lista) => {
        setVisitas(lista);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar las visitas'))
      .finally(() => setCargando(false));
  }, [filtroEstado, filtroTecnico, filtroDepartamento, filtroDesde, filtroHasta]);

  const hayFiltros = Boolean(filtroEstado || filtroTecnico || filtroDepartamento || filtroDesde || filtroHasta);

  function limpiarFiltros() {
    setFiltroEstado('');
    setFiltroTecnico('');
    setFiltroDepartamento('');
    setFiltroDesde('');
    setFiltroHasta('');
  }

  function guardada(v: VisitaResumen) {
    setVisitas((lista) => ordenar(lista.some((x) => x.id === v.id) ? lista.map((x) => (x.id === v.id ? v : x)) : [...lista, v]));
    setFormulario(null);
  }

  return (
    <>
      <PageHeader
        titulo="Visitas técnicas"
        descripcion="Programación y estado de las visitas a los proyectos."
        acciones={
          formulario === null && (
            <Button size="lg" onClick={() => setFormulario('nueva')}>
              <Plus /> Programar visita
            </Button>
          )
        }
      />

      {formulario !== null && (
        <VisitaForm
          key={formulario === 'nueva' ? 'nueva' : formulario.id}
          visita={formulario === 'nueva' ? undefined : formulario}
          onGuardado={guardada}
          onCancelar={() => setFormulario(null)}
        />
      )}

      {/* Filtros: estado, técnico, territorio y rango de fechas (HU-17, CA2) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Campo etiqueta="Estado">
          <SelectNativo value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value as EstadoVisita | '')}>
            <option value="">Todos</option>
            {ESTADOS.map((e) => (
              <option key={e} value={e}>
                {NOMBRE_ESTADO_VISITA[e]}
              </option>
            ))}
          </SelectNativo>
        </Campo>
        <Campo etiqueta="Técnico">
          <SelectNativo value={filtroTecnico} onChange={(e) => setFiltroTecnico(e.target.value)}>
            <option value="">Todos</option>
            {tecnicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </SelectNativo>
        </Campo>
        <Campo etiqueta="Departamento">
          <SelectNativo value={filtroDepartamento} onChange={(e) => setFiltroDepartamento(e.target.value)}>
            <option value="">Todos</option>
            {departamentos.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </SelectNativo>
        </Campo>
        <Campo etiqueta="Desde">
          <Input type="date" value={filtroDesde} max={filtroHasta || undefined} onChange={(e) => setFiltroDesde(e.target.value)} />
        </Campo>
        <Campo etiqueta="Hasta">
          <Input type="date" value={filtroHasta} min={filtroDesde || undefined} onChange={(e) => setFiltroHasta(e.target.value)} />
        </Campo>
      </div>

      <div className="-mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{cargando ? 'Buscando…' : `${visitas.length} visita(s) encontrada(s)`}</span>
        <div className="flex flex-wrap items-center gap-2">
          {hayFiltros && (
            <Button variant="ghost" size="sm" onClick={limpiarFiltros}>
              <FilterX /> Limpiar filtros
            </Button>
          )}
          {/* Lista o calendario */}
          <div role="group" aria-label="Forma de ver las visitas" className="flex rounded-lg border bg-card p-0.5">
            {(
              [
                ['lista', 'Lista', List],
                ['calendario', 'Calendario', CalendarDays],
              ] as const
            ).map(([valor, texto, Icono]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={vista === valor}
                onClick={() => setVista(valor)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-sm transition-colors',
                  vista === valor ? 'bg-sidebar font-medium text-white dark:bg-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icono className="size-4" /> {texto}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <MensajeError>{error}</MensajeError>}

      {vista === 'calendario' ? (
        <CalendarioVisitas visitas={visitas} />
      ) : (
      <Card className="gap-0 py-0">
        <Table className="min-w-205">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Código</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead>Proyecto</TableHead>
              <TableHead>Técnico</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando && <FilaMensaje columnas={7}>Cargando visitas…</FilaMensaje>}
            {!cargando && visitas.length === 0 && <FilaMensaje columnas={7}>No hay visitas con estos filtros.</FilaMensaje>}
            {visitas.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="font-semibold">
                  <Link to={`/visitas/${v.id}`} className="text-primary underline-offset-4 hover:underline">
                    {v.codigo}
                  </Link>
                </TableCell>
                <TableCell className="tabular-nums">{formatoFecha(v.fechaProgramada)}</TableCell>
                <TableCell>
                  <span className="font-medium">{v.proyecto.codigo}</span>
                  <span className="block text-xs text-muted-foreground">
                    {v.proyecto.municipio}, {v.proyecto.departamento}
                  </span>
                </TableCell>
                <TableCell>{v.tecnico.nombre}</TableCell>
                <TableCell>{NOMBRE_TIPO_VISITA[v.tipo]}</TableCell>
                <TableCell>
                  <EstadoBadge tono={TONO_ESTADO_VISITA[v.estado]}>{NOMBRE_ESTADO_VISITA[v.estado]}</EstadoBadge>
                </TableCell>
                <TableCell className="text-right">
                  {v.estado === 'PROGRAMADA' && (
                    <Button variant="outline" size="sm" onClick={() => setFormulario(v)}>
                      <CalendarClock /> Reprogramar
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      )}
    </>
  );
}