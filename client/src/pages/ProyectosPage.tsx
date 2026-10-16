import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { MapPin, Pencil, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EstadoBadge } from '@/components/EstadoBadge';
import { FilaMensaje } from '@/components/FilaMensaje';
import { MapaProyectos } from '@/components/MapaProyectos';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { ProyectoForm } from '@/components/ProyectoForm';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { TONO_ESTADO_PROYECTO } from '@/lib/estados';
import { NOMBRE_ESTADO_PROYECTO, type Proyecto } from '@/types';

export function ProyectosPage() {
  const { usuario } = useAuth();
  const puedeEditar = usuario?.rol === 'COORDINADOR'; // Tabla 3: solo el coordinador crea y edita

  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // null: sin formulario · 'nuevo': crear · Proyecto: editar ese proyecto
  const [formulario, setFormulario] = useState<Proyecto | 'nuevo' | null>(null);
  // Proyecto elegido en el mapa o en la tabla, y región (departamento) para filtrar.
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [region, setRegion] = useState<string | null>(null);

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

  const columnas = puedeEditar ? 5 : 4;

  // Regiones (departamentos) con cuántos proyectos tiene cada una.
  const regiones = Object.entries(
    proyectos.reduce<Record<string, number>>((cuenta, p) => {
      cuenta[p.departamento] = (cuenta[p.departamento] ?? 0) + 1;
      return cuenta;
    }, {}),
  ).sort(([a], [b]) => a.localeCompare(b));
  const enRegion = (p: Proyecto) => region === null || p.departamento === region;
  const visibles = proyectos.filter(enRegion);

  // Al elegir un proyecto en la lista del mapa se resalta su fila en la tabla.
  function seleccionar(id: string) {
    setSeleccionado(id);
    setTimeout(() => document.getElementById(`proyecto-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
  }

  function elegirRegion(departamento: string | null) {
    setRegion(departamento);
    setSeleccionado(null);
  }

  return (
    <>
      <PageHeader
        titulo="Proyectos"
        descripcion="Proyectos energéticos sobre los que se programan las visitas."
        acciones={
          puedeEditar &&
          formulario === null && (
            <Button size="lg" onClick={() => setFormulario('nuevo')}>
              <Plus /> Nuevo proyecto
            </Button>
          )
        }
      />

      {formulario !== null && (
        <ProyectoForm
          key={formulario === 'nuevo' ? 'nuevo' : formulario.id}
          proyecto={formulario === 'nuevo' ? undefined : formulario}
          onGuardado={guardado}
          onCancelar={() => setFormulario(null)}
        />
      )}

      <div className="relative w-full max-w-md">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Buscar proyectos"
          placeholder="Buscar por código, nombre, municipio o departamento"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="pl-9"
        />
      </div>

      {error && <MensajeError>{error}</MensajeError>}

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-20">
          <MapaProyectos
            proyectos={proyectos}
            region={region}
            onRegion={elegirRegion}
            seleccionado={seleccionado}
            onSeleccionar={seleccionar}
          />
        </div>

        <div className="grid min-w-0 content-start gap-4">
          {/* Filtro por región */}
          {regiones.length > 1 && (
            <div role="group" aria-label="Filtrar por región" className="flex flex-wrap gap-2">
              {[[null, proyectos.length] as const, ...regiones].map(([dep, n]) => (
                <button
                  key={dep ?? 'todas'}
                  type="button"
                  aria-pressed={region === dep}
                  onClick={() => elegirRegion(dep)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-sm transition-colors',
                    region === dep ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted',
                  )}
                >
                  {dep ?? 'Todas las regiones'} <span className="tabular-nums opacity-70">{n}</span>
                </button>
              ))}
            </div>
          )}

      <Card className="gap-0 py-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-5">Proyecto</TableHead>
              <TableHead>Ubicación</TableHead>
              <TableHead className="text-center">Estado</TableHead>
              <TableHead className="text-center">Visitas</TableHead>
              {puedeEditar && (
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando && <FilaMensaje columnas={columnas}>Cargando proyectos…</FilaMensaje>}
            {!cargando && proyectos.length === 0 && (
              <FilaMensaje columnas={columnas}>
                {busqueda.trim() ? `No se encontraron proyectos con «${busqueda.trim()}».` : 'Aún no hay proyectos registrados.'}
              </FilaMensaje>
            )}
            {visibles.map((p) => (
              <TableRow
                key={p.id}
                id={`proyecto-${p.id}`}
                onClick={() => setSeleccionado(p.id)}
                className={cn('cursor-pointer', p.id === seleccionado && 'bg-accent/70 hover:bg-accent/70')}
              >
                <TableCell className="py-3.5 pl-5 whitespace-normal">
                  <Link
                    to={`/proyectos/${p.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {p.codigo}
                  </Link>
                  <span className="block text-sm">{p.nombre}</span>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <span className="inline-flex items-center gap-2 text-muted-foreground">
                    <MapPin className="size-4 shrink-0" />
                    <span>
                      {p.municipio}
                      <span className="block text-xs">{p.departamento}</span>
                    </span>
                  </span>
                </TableCell>
                <TableCell className="text-center">
                  <EstadoBadge tono={TONO_ESTADO_PROYECTO[p.estado]}>{NOMBRE_ESTADO_PROYECTO[p.estado]}</EstadoBadge>
                </TableCell>
                <TableCell className="text-center tabular-nums">{p._count?.visitas ?? 0}</TableCell>
                {puedeEditar && (
                  <TableCell className="pr-4 text-right">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Editar ${p.codigo}`}
                      title="Editar"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFormulario(p);
                      }}
                    >
                      <Pencil />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
        </div>
      </div>
    </>
  );
}
