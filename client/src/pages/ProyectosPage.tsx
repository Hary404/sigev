import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { MapPin, Pencil, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EstadoBadge } from '@/components/EstadoBadge';
import { FilaMensaje } from '@/components/FilaMensaje';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { ProyectoForm } from '@/components/ProyectoForm';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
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

  const columnas = puedeEditar ? 6 : 5;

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

      <Card className="gap-0 py-0">
        <Table className="min-w-180">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Código</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead>Ubicación</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Visitas</TableHead>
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
            {proyectos.map((p) => (
              <TableRow key={p.id}>
                  <TableCell className="font-semibold">
                  <Link to={`/proyectos/${p.id}`} className="text-primary underline-offset-4 hover:underline">
                    {p.codigo}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-normal">{p.nombre}</TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <MapPin className="size-3.5" />
                    {p.municipio}, {p.departamento}
                  </span>
                </TableCell>
                <TableCell>
                  <EstadoBadge tono={TONO_ESTADO_PROYECTO[p.estado]}>{NOMBRE_ESTADO_PROYECTO[p.estado]}</EstadoBadge>
                </TableCell>
                <TableCell className="text-right tabular-nums">{p._count?.visitas ?? 0}</TableCell>
                {puedeEditar && (
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => setFormulario(p)}>
                      <Pencil /> Editar
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
