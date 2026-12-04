import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { FileSpreadsheet, FilterX, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CABECERA, Cifras, EstadoPunto } from '@/components/Editorial';
import { FilasCargando } from '@/components/Cargando';
import { EstadoVacio } from '@/components/EstadoVacio';
import { FilaMensaje } from '@/components/FilaMensaje';
import { MapaProyectos } from '@/components/MapaProyectos';
import { MensajeError } from '@/components/MensajeError';
import { ProyectoForm } from '@/components/ProyectoForm';
import { SelectNativo } from '@/components/SelectNativo';
import { VentanaFormulario } from '@/components/VentanaFormulario';
import { useAuth } from '@/hooks/useAuth';
import { avisar } from '@/lib/avisos';
import { api } from '@/lib/api';
import { confirmar } from '@/lib/confirmar';
import { descargarExcel, marcaGenerado } from '@/lib/excel';
import { formatoFecha } from '@/lib/fechas';
import { cn } from '@/lib/utils';
import { TONO_ESTADO_PROYECTO } from '@/lib/estados';
import { NOMBRE_ESTADO_PROYECTO, type EstadoProyecto, type Proyecto } from '@/types';

// Formas de ordenar la tabla (y el Excel).
type Orden =
  | 'CODIGO_ASC'
  | 'CODIGO_DESC'
  | 'NOMBRE_ASC'
  | 'NOMBRE_DESC'
  | 'CREADO_DESC'
  | 'CREADO_ASC'
  | 'VISITAS_DESC'
  | 'VISITAS_ASC'
  | 'UBICACION_ASC'
  | 'ESTADO_ASC';

const texto = (a: string, b: string) => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
const visitas = (p: Proyecto) => p._count?.visitas ?? 0;

const ORDENES: { valor: Orden; texto: string; comparar: (a: Proyecto, b: Proyecto) => number }[] = [
  { valor: 'CODIGO_ASC', texto: 'Código (ascendente)', comparar: (a, b) => texto(a.codigo, b.codigo) },
  { valor: 'CODIGO_DESC', texto: 'Código (descendente)', comparar: (a, b) => texto(b.codigo, a.codigo) },
  { valor: 'NOMBRE_ASC', texto: 'Nombre (A → Z)', comparar: (a, b) => texto(a.nombre, b.nombre) },
  { valor: 'NOMBRE_DESC', texto: 'Nombre (Z → A)', comparar: (a, b) => texto(b.nombre, a.nombre) },
  { valor: 'CREADO_DESC', texto: 'Registrados más recientes', comparar: (a, b) => b.creadoEn.localeCompare(a.creadoEn) },
  { valor: 'CREADO_ASC', texto: 'Registrados más antiguos', comparar: (a, b) => a.creadoEn.localeCompare(b.creadoEn) },
  { valor: 'VISITAS_DESC', texto: 'Más visitas', comparar: (a, b) => visitas(b) - visitas(a) || texto(a.codigo, b.codigo) },
  { valor: 'VISITAS_ASC', texto: 'Menos visitas', comparar: (a, b) => visitas(a) - visitas(b) || texto(a.codigo, b.codigo) },
  {
    valor: 'UBICACION_ASC',
    texto: 'Departamento y municipio',
    comparar: (a, b) => texto(a.departamento, b.departamento) || texto(a.municipio, b.municipio),
  },
  {
    valor: 'ESTADO_ASC',
    texto: 'Estado',
    comparar: (a, b) => texto(NOMBRE_ESTADO_PROYECTO[a.estado], NOMBRE_ESTADO_PROYECTO[b.estado]) || texto(a.codigo, b.codigo),
  },
];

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
  const [estado, setEstado] = useState<EstadoProyecto | null>(null);
  const [orden, setOrden] = useState<Orden>('CODIGO_ASC');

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
    avisar.exito(proyectos.some((x) => x.id === p.id) ? 'Proyecto actualizado' : 'Proyecto creado', `${p.codigo} · ${p.nombre}`);
    setProyectos((lista) => {
      const existe = lista.find((x) => x.id === p.id);
      const conConteo = { ...p, _count: existe?._count ?? { visitas: 0 } };
      const nueva = existe ? lista.map((x) => (x.id === p.id ? conConteo : x)) : [...lista, conConteo];
      return nueva.sort((a, b) => a.codigo.localeCompare(b.codigo));
    });
    setFormulario(null);
  }

  // Solo se eliminan proyectos sin visitas; el servidor lo vuelve a comprobar.
  async function eliminar(p: Proyecto) {
    const visitas = p._count?.visitas ?? 0;
    if (visitas > 0) {
      avisar.error(
        'No se puede eliminar',
        `${p.codigo} tiene ${visitas} visita(s). Para conservar su historial, cámbiale el estado a «Finalizado» o «Suspendido».`,
      );
      return;
    }
    const ok = await confirmar({
      titulo: `¿Eliminar ${p.codigo}?`,
      descripcion: `Se borrará «${p.nombre}». Esta acción no se puede deshacer.`,
      textoConfirmar: 'Eliminar proyecto',
      peligro: true,
    });
    if (!ok) return;
    try {
      await api(`/proyectos/${p.id}`, { method: 'DELETE' });
      setProyectos((lista) => lista.filter((x) => x.id !== p.id));
      if (seleccionado === p.id) setSeleccionado(null);
      avisar.exito('Proyecto eliminado', `${p.codigo} · ${p.nombre}`);
    } catch (err) {
      avisar.error('No se pudo eliminar', err instanceof Error ? err.message : undefined);
    }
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
  const visibles = proyectos
    .filter((p) => enRegion(p) && (estado === null || p.estado === estado))
    .sort(ORDENES.find((o) => o.valor === orden)!.comparar);

  // Tarjetas por estado: tocar una filtra la tabla (y tocarla otra vez quita el filtro).
  const contar = (e: EstadoProyecto) => proyectos.filter((p) => p.estado === e).length;
  const alternarEstado = (e: EstadoProyecto) => {
    setEstado(estado === e ? null : e);
    setSeleccionado(null);
  };

  // Al elegir un proyecto en la lista del mapa se resalta su fila en la tabla.
  function seleccionar(id: string) {
    setSeleccionado(id);
    setTimeout(() => document.getElementById(`proyecto-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
  }

  function elegirRegion(departamento: string | null) {
    setRegion(departamento);
    setSeleccionado(null);
  }

  const hayFiltros = estado !== null || region !== null || busqueda.trim() !== '';
  function limpiarFiltros() {
    setEstado(null);
    setRegion(null);
    setBusqueda('');
    setSeleccionado(null);
  }

  // Descarga en Excel los proyectos que se están viendo.
  function exportar() {
    const { fecha, texto } = marcaGenerado();
    const filtros = [
      estado && `Estado: ${NOMBRE_ESTADO_PROYECTO[estado]}`,
      region && `Región: ${region}`,
      busqueda.trim() && `Búsqueda «${busqueda.trim()}»`,
    ].filter(Boolean);
    descargarExcel({
      nombreArchivo: `SIGEV_proyectos_${fecha}`,
      hoja: 'Proyectos',
      titulo: 'SIGEV · Reporte de proyectos energéticos',
      subtitulo: `Generado el ${texto} · ${filtros.length ? filtros.join(' · ') : 'Sin filtros'} · Orden: ${ORDENES.find((o) => o.valor === orden)!.texto.toLowerCase()} · ${visibles.length} proyecto(s) · Datos simulados`,
      filas: visibles,
      columnas: [
        { titulo: 'Código', ancho: 12, valor: (p) => p.codigo },
        { titulo: 'Nombre', ancho: 36, valor: (p) => p.nombre },
        { titulo: 'Estado', ancho: 15, valor: (p) => NOMBRE_ESTADO_PROYECTO[p.estado] },
        { titulo: 'Municipio', ancho: 18, valor: (p) => p.municipio },
        { titulo: 'Departamento', ancho: 16, valor: (p) => p.departamento },
        { titulo: 'Centro poblado', ancho: 22, valor: (p) => p.centroPoblado ?? 'Cabecera municipal' },
        { titulo: 'Código DIVIPOLA', ancho: 14, valor: (p) => p.codigoDivipola },
        { titulo: 'Latitud', ancho: 12, valor: (p) => p.latitud },
        { titulo: 'Longitud', ancho: 12, valor: (p) => p.longitud },
        { titulo: 'Visitas', ancho: 9, valor: (p) => p._count?.visitas ?? 0 },
        { titulo: 'Descripción', ancho: 50, valor: (p) => p.descripcion },
        { titulo: 'Creado', ancho: 13, valor: (p) => formatoFecha(p.creadoEn) },
      ],
    });
    avisar.exito('Reporte descargado', `${visibles.length} proyecto(s) en Excel`);
  }

  return (
    <>
      {/* Encabezado: título, acciones y cifras por estado */}
      <header className="grid gap-6 pt-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">Proyectos</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="lg" onClick={exportar} disabled={cargando || visibles.length === 0}>
              <FileSpreadsheet /> Descargar Excel
            </Button>
            {puedeEditar && (
              <Button size="lg" onClick={() => setFormulario('nuevo')}>
                <Plus /> Nuevo proyecto
              </Button>
            )}
          </div>
        </div>
        <Cifras
          items={[
            { n: contar('EN_EJECUCION'), texto: 'en ejecución', activa: estado === 'EN_EJECUCION', onClick: () => alternarEstado('EN_EJECUCION') },
            { n: contar('PLANIFICADO'), texto: 'planificados', activa: estado === 'PLANIFICADO', onClick: () => alternarEstado('PLANIFICADO') },
            { n: contar('SUSPENDIDO'), texto: 'suspendidos', rojo: true, activa: estado === 'SUSPENDIDO', onClick: () => alternarEstado('SUSPENDIDO') },
            { n: contar('FINALIZADO'), texto: 'finalizados', activa: estado === 'FINALIZADO', onClick: () => alternarEstado('FINALIZADO') },
          ]}
        />
      </header>

      {/* Crear o editar: ventana centrada */}
      <VentanaFormulario
        abierta={formulario !== null}
        onCerrar={() => setFormulario(null)}
        titulo={formulario === 'nuevo' ? 'Nuevo proyecto' : 'Editar proyecto'}
      >
        {formulario !== null && (
          <ProyectoForm
            key={formulario === 'nuevo' ? 'nuevo' : formulario.id}
            proyecto={formulario === 'nuevo' ? undefined : formulario}
            onGuardado={guardado}
            onCancelar={() => setFormulario(null)}
          />
        )}
      </VentanaFormulario>

      {error && <MensajeError>{error}</MensajeError>}

      <div className="mt-4 grid items-start gap-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-20">
          <MapaProyectos
            proyectos={proyectos.filter((p) => estado === null || p.estado === estado)}
            region={region}
            onRegion={elegirRegion}
            seleccionado={seleccionado}
            onSeleccionar={seleccionar}
          />
        </div>

        <section className="grid min-w-0 content-start gap-4">
          {/* Búsqueda y resultado sobre una línea fina */}
          <div className="flex flex-wrap items-center gap-3 border-b pb-3">
            <div className="relative w-full sm:max-w-sm">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Buscar proyectos"
                placeholder="Buscar por código, nombre o municipio"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-9"
              />
            </div>
            {/* Filtro por región (departamento) */}
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Región</span>
              <SelectNativo
                value={region ?? ''}
                onChange={(e) => elegirRegion(e.target.value || null)}
                className="w-52"
              >
                <option value="">Todas ({proyectos.length})</option>
                {regiones.map(([dep, n]) => (
                  <option key={dep} value={dep}>
                    {dep} ({n})
                  </option>
                ))}
              </SelectNativo>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Ordenar por</span>
              <SelectNativo value={orden} onChange={(e) => setOrden(e.target.value as Orden)} className="w-56">
                {ORDENES.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </SelectNativo>
            </label>
            <p className="text-sm text-muted-foreground sm:ml-auto">
              {cargando ? 'Buscando…' : <><span className="font-semibold text-foreground tabular-nums">{visibles.length}</span> de {proyectos.length}</>}
              {hayFiltros && (
                <button
                  type="button"
                  onClick={limpiarFiltros}
                  className="ml-3 inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                >
                  <FilterX className="size-3.5" /> Limpiar filtros
                </button>
              )}
            </p>
          </div>

          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={cn(CABECERA, 'pl-0')}>Proyecto</TableHead>
                <TableHead className={CABECERA}>Ubicación</TableHead>
                <TableHead className={CABECERA}>Estado</TableHead>
                <TableHead className={cn(CABECERA, 'text-right')}>Visitas</TableHead>
                {puedeEditar && (
                  <TableHead className={CABECERA}>
                    <span className="sr-only">Acciones</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {cargando && <FilasCargando columnas={columnas} texto="Cargando proyectos…" />}
              {!cargando && proyectos.length === 0 && (
                <FilaMensaje columnas={columnas}>
                  <EstadoVacio
                    ilustracion={busqueda.trim() ? 'busqueda' : 'carpeta'}
                    borde={false}
                    className="py-0"
                    titulo={busqueda.trim() ? 'Sin resultados' : 'Aún no hay proyectos'}
                    descripcion={
                      busqueda.trim()
                        ? `No se encontraron proyectos con «${busqueda.trim()}».`
                        : 'Registra el primer proyecto para empezar a programar visitas.'
                    }
                  />
                </FilaMensaje>
              )}
              {!cargando && proyectos.length > 0 && visibles.length === 0 && (
                <FilaMensaje columnas={columnas}>
                  <EstadoVacio
                    ilustracion="busqueda"
                    borde={false}
                    className="py-0"
                    titulo="Ningún proyecto coincide"
                    descripcion={`No hay proyectos ${estado ? `«${NOMBRE_ESTADO_PROYECTO[estado].toLowerCase()}»` : ''} ${region ? `en ${region}` : ''}.`}
                    accion={
                      <Button variant="outline" onClick={limpiarFiltros}>
                        Quitar filtros
                      </Button>
                    }
                  />
                </FilaMensaje>
              )}
              {!cargando &&
                visibles.map((p) => (
                  <TableRow
                    key={p.id}
                    id={`proyecto-${p.id}`}
                    onClick={() => setSeleccionado(p.id)}
                    className={cn(
                      'group cursor-pointer border-border/70 hover:bg-muted/50',
                      p.id === seleccionado && 'bg-accent/60 shadow-[inset_3px_0_0_var(--solar)] hover:bg-accent/60',
                    )}
                  >
                    <TableCell className="py-3.5 pl-0 whitespace-normal">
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
                      <span className="font-medium">{p.municipio}</span>
                      <span className="block text-xs text-muted-foreground">
                        {p.centroPoblado ? `${p.centroPoblado} · ` : ''}
                        {p.departamento}
                      </span>
                    </TableCell>
                    <TableCell>
                      <EstadoPunto tono={TONO_ESTADO_PROYECTO[p.estado]}>{NOMBRE_ESTADO_PROYECTO[p.estado]}</EstadoPunto>
                    </TableCell>
                    <TableCell className="text-right font-heading text-base font-bold tabular-nums">{p._count?.visitas ?? 0}</TableCell>
                    {puedeEditar && (
                      <TableCell className="pr-0 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Editar ${p.codigo}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setFormulario(p);
                          }}
                          className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 opacity-60 transition group-hover:opacity-100 hover:underline"
                        >
                          <Pencil className="size-3.5" /> Editar
                        </button>
                        <button
                          type="button"
                          aria-label={`Eliminar ${p.codigo}`}
                          title={(p._count?.visitas ?? 0) > 0 ? 'Tiene visitas: cambia su estado en lugar de eliminarlo' : 'Eliminar proyecto'}
                          onClick={(e) => {
                            e.stopPropagation();
                            void eliminar(p);
                          }}
                          className="ml-3 inline-flex items-center gap-1 text-sm font-medium text-destructive underline-offset-4 opacity-60 transition group-hover:opacity-100 hover:underline"
                        >
                          <Trash2 className="size-3.5" /> Eliminar
                        </button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </section>
      </div>
    </>
  );
}
