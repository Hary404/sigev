import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CalendarClock, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EstadoBadge } from '@/components/EstadoBadge';
import { FilaMensaje } from '@/components/FilaMensaje';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { SelectNativo } from '@/components/SelectNativo';
import { VisitaForm } from '@/components/VisitaForm';
import { api } from '@/lib/api';
import { TONO_ESTADO_VISITA } from '@/lib/estados';
import { formatoFecha } from '@/lib/fechas';
import {
  NOMBRE_ESTADO_VISITA,
  NOMBRE_TIPO_VISITA,
  type EstadoVisita,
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

      <div className="flex flex-wrap gap-3">
        <SelectNativo
          aria-label="Filtrar por estado"
          className="w-full sm:w-56"
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value as EstadoVisita | '')}
        >
          <option value="">Todos los estados</option>
          {ESTADOS.map((e) => (
            <option key={e} value={e}>
              {NOMBRE_ESTADO_VISITA[e]}
            </option>
          ))}
        </SelectNativo>
        <SelectNativo
          aria-label="Filtrar por técnico"
          className="w-full sm:w-56"
          value={filtroTecnico}
          onChange={(e) => setFiltroTecnico(e.target.value)}
        >
          <option value="">Todos los técnicos</option>
          {tecnicos.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nombre}
            </option>
          ))}
        </SelectNativo>
      </div>

      {error && <MensajeError>{error}</MensajeError>}

      <Card className="gap-0 py-0">
        <Table className="min-w-[820px]">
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
    </>
  );
}
