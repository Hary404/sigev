import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { CalendarClock, CalendarDays, FileSpreadsheet, FilterX, List, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CalendarioVisitas } from '@/components/CalendarioVisitas';
import { Campo } from '@/components/Campo';
import { CABECERA, Cifras, EstadoPunto } from '@/components/Editorial';
import { FilasCargando } from '@/components/Cargando';
import { EstadoVacio } from '@/components/EstadoVacio';
import { FilaMensaje } from '@/components/FilaMensaje';
import { MensajeError } from '@/components/MensajeError';
import { SelectNativo } from '@/components/SelectNativo';
import { VentanaFormulario } from '@/components/VentanaFormulario';
import { VisitaForm } from '@/components/VisitaForm';
import { avisar } from '@/lib/avisos';
import { api } from '@/lib/api';
import { TONO_ESTADO_VISITA } from '@/lib/estados';
import { cuandoRelativo, diasDesdeHoy, formatoFecha } from '@/lib/fechas';
import { descargarExcel, marcaGenerado } from '@/lib/excel';
import { cn } from '@/lib/utils';
import {
  NOMBRE_ESTADO_VISITA,
  NOMBRE_TIPO_VISITA,
  type EstadoVisita,
  type Proyecto,
  type Resumen,
  type TecnicoOpcion,
  type VisitaResumen,
} from '@/types';

const ESTADOS = Object.keys(NOMBRE_ESTADO_VISITA) as EstadoVisita[];

// Ordena por fecha y, en la misma fecha, por código.
const ordenar = (lista: VisitaResumen[]) =>
  [...lista].sort((a, b) => a.fechaProgramada.localeCompare(b.fechaProgramada) || a.codigo.localeCompare(b.codigo));

export function VisitasPage() {
  const navigate = useNavigate();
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
  const [filtroDesde, setFiltroDesde] = useState(() => parametros.get('desde') ?? '');
  const [filtroHasta, setFiltroHasta] = useState(() => parametros.get('hasta') ?? '');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // null: sin formulario · 'nueva': programar · VisitaResumen: reprogramar esa visita
  const [formulario, setFormulario] = useState<VisitaResumen | 'nueva' | null>(null);
  // Cómo se muestran las visitas: tabla (por defecto) o calendario del mes.
  const [vista, setVista] = useState<'lista' | 'calendario'>('lista');

  // Totales por estado para las tarjetas de arriba (no dependen de los filtros).
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const cargarResumen = () =>
    api<Resumen>('/resumen')
      .then(setResumen)
      .catch(() => setResumen(null));

  // Técnicos para el filtro (se cargan una sola vez).
  useEffect(() => {
    api<Resumen>('/resumen')
      .then(setResumen)
      .catch(() => setResumen(null));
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
    avisar.exito(visitas.some((x) => x.id === v.id) ? 'Visita reprogramada' : 'Visita programada', `${v.codigo} · ${v.proyecto.municipio}`);
    setVisitas((lista) => ordenar(lista.some((x) => x.id === v.id) ? lista.map((x) => (x.id === v.id ? v : x)) : [...lista, v]));
    setFormulario(null);
    void cargarResumen();
  }

  // Las cifras filtran por estado; si ya está ese filtro, lo quitan.
  const porEstado = (e: EstadoVisita) => resumen?.visitasPorEstado[e] ?? 0;
  const alternarEstado = (e: EstadoVisita) => setFiltroEstado(filtroEstado === e ? '' : e);
  const sinIniciar = (v: VisitaResumen) => v.estado === 'PROGRAMADA' && diasDesdeHoy(v.fechaProgramada) < 0;

  // Descarga en Excel lo que se está viendo (con los filtros aplicados).
  function exportar() {
    const { fecha, texto } = marcaGenerado();
    const filtros = [
      filtroEstado && `Estado: ${NOMBRE_ESTADO_VISITA[filtroEstado]}`,
      filtroTecnico && `Técnico: ${tecnicos.find((t) => t.id === filtroTecnico)?.nombre ?? ''}`,
      filtroDepartamento && `Departamento: ${filtroDepartamento}`,
      filtroDesde && `Desde ${formatoFecha(filtroDesde)}`,
      filtroHasta && `Hasta ${formatoFecha(filtroHasta)}`,
    ].filter(Boolean);
    descargarExcel({
      nombreArchivo: `SIGEV_visitas_${fecha}`,
      hoja: 'Visitas',
      titulo: 'SIGEV · Reporte de visitas técnicas',
      subtitulo: `Generado el ${texto} · ${filtros.length ? filtros.join(' · ') : 'Sin filtros'} · ${visitas.length} visita(s) · Datos simulados`,
      filas: visitas,
      columnas: [
        { titulo: 'Código', ancho: 15, valor: (v) => v.codigo },
        { titulo: 'Fecha programada', ancho: 14, valor: (v) => formatoFecha(v.fechaProgramada) },
        { titulo: 'Estado', ancho: 22, valor: (v) => (sinIniciar(v) ? 'Programada (sin iniciar)' : NOMBRE_ESTADO_VISITA[v.estado]) },
        { titulo: 'Tipo de visita', ancho: 22, valor: (v) => NOMBRE_TIPO_VISITA[v.tipo] },
        { titulo: 'Código del proyecto', ancho: 14, valor: (v) => v.proyecto.codigo },
        { titulo: 'Proyecto', ancho: 34, valor: (v) => v.proyecto.nombre },
        { titulo: 'Municipio', ancho: 18, valor: (v) => v.proyecto.municipio },
        { titulo: 'Departamento', ancho: 16, valor: (v) => v.proyecto.departamento },
        { titulo: 'Técnico', ancho: 24, valor: (v) => v.tecnico.nombre },
        { titulo: 'Objetivo', ancho: 50, valor: (v) => v.objetivo },
        { titulo: 'Instrucciones', ancho: 40, valor: (v) => v.instrucciones },
      ],
    });
    avisar.exito('Reporte descargado', `${visitas.length} visita(s) en Excel`);
  }

  return (
    <>
      {/* Encabezado: título, acciones y cifras por estado */}
      <header className="grid gap-6 pt-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">Visitas técnicas</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="lg" onClick={exportar} disabled={cargando || visitas.length === 0}>
              <FileSpreadsheet /> Descargar Excel
            </Button>
            <Button size="lg" onClick={() => setFormulario('nueva')}>
              <Plus /> Programar visita
            </Button>
          </div>
        </div>
        <Cifras
          items={[
            { n: porEstado('PROGRAMADA'), texto: 'programadas', activa: filtroEstado === 'PROGRAMADA', onClick: () => alternarEstado('PROGRAMADA') },
            {
              n: porEstado('EN_CURSO') + porEstado('PENDIENTE_SINCRONIZACION'),
              texto: 'en curso',
              activa: filtroEstado === 'EN_CURSO',
              onClick: () => alternarEstado('EN_CURSO'),
            },
            { n: porEstado('REGISTRADA'), texto: 'por revisar', activa: filtroEstado === 'REGISTRADA', onClick: () => alternarEstado('REGISTRADA') },
            { n: porEstado('REVISADA'), texto: 'revisadas', activa: filtroEstado === 'REVISADA', onClick: () => alternarEstado('REVISADA') },
          ]}
        />
      </header>

      {/* Programar o reprogramar: ventana centrada */}
      <VentanaFormulario
        abierta={formulario !== null}
        onCerrar={() => setFormulario(null)}
        titulo={formulario === 'nueva' ? 'Programar visita' : 'Reprogramar visita'}
      >
        {formulario !== null && (
          <VisitaForm
            key={formulario === 'nueva' ? 'nueva' : formulario.id}
            visita={formulario === 'nueva' ? undefined : formulario}
            onGuardado={guardada}
            onCancelar={() => setFormulario(null)}
          />
        )}
      </VentanaFormulario>

      <section className="mt-4 grid gap-4">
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

        {/* Barra: resultado, limpiar y lista/calendario, sobre una línea fina */}
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b">
          <p className="pb-2 text-sm text-muted-foreground">
            {cargando ? 'Buscando…' : <><span className="font-semibold text-foreground tabular-nums">{visitas.length}</span> visita(s)</>}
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
          <div role="tablist" aria-label="Forma de ver las visitas" className="-mb-px flex gap-5">
            {(
              [
                ['lista', 'Lista', List],
                ['calendario', 'Calendario', CalendarDays],
              ] as const
            ).map(([valor, texto, Icono]) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={vista === valor}
                onClick={() => setVista(valor)}
                className={cn(
                  'inline-flex items-center gap-1.5 border-b-2 pb-2 text-sm transition-colors',
                  vista === valor ? 'border-foreground font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                <Icono className="size-4" /> {texto}
              </button>
            ))}
          </div>
        </div>

        {error && <MensajeError>{error}</MensajeError>}

        {vista === 'calendario' ? (
          <CalendarioVisitas visitas={visitas} />
        ) : (
          <Table className="min-w-205">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={cn(CABECERA, 'pl-0')}>Visita</TableHead>
                <TableHead className={CABECERA}>Fecha</TableHead>
                <TableHead className={CABECERA}>Proyecto</TableHead>
                <TableHead className={CABECERA}>Técnico</TableHead>
                <TableHead className={CABECERA}>Estado</TableHead>
                <TableHead className={CABECERA}>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cargando && <FilasCargando columnas={6} texto="Cargando visitas…" />}
              {!cargando && visitas.length === 0 && (
                <FilaMensaje columnas={6}>
                  <EstadoVacio
                    ilustracion={hayFiltros ? 'busqueda' : 'calendario'}
                    borde={false}
                    className="py-0"
                    titulo={hayFiltros ? 'Ninguna visita coincide' : 'Aún no hay visitas'}
                    descripcion={hayFiltros ? 'Prueba con otros filtros o quítalos.' : 'Programa la primera visita con el botón de arriba.'}
                    accion={
                      hayFiltros && (
                        <Button variant="outline" onClick={limpiarFiltros}>
                          Quitar filtros
                        </Button>
                      )
                    }
                  />
                </FilaMensaje>
              )}
              {!cargando &&
                visitas.map((v) => (
                  <TableRow
                    key={v.id}
                    onClick={() => navigate(`/visitas/${v.id}`)}
                    className="group cursor-pointer border-border/70 hover:bg-muted/50"
                  >
                    <TableCell className="py-3.5 pl-0">
                      <Link
                        to={`/visitas/${v.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-semibold text-primary underline-offset-4 group-hover:underline"
                      >
                        {v.codigo}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{NOMBRE_TIPO_VISITA[v.tipo]}</span>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatoFecha(v.fechaProgramada)}
                      <span className="block text-xs text-muted-foreground">{cuandoRelativo(v.fechaProgramada)}</span>
                    </TableCell>
                    <TableCell className="max-w-72 whitespace-normal">
                      <span className="font-medium">{v.proyecto.municipio}</span>
                      <span className="text-muted-foreground">, {v.proyecto.departamento}</span>
                      <span className="block truncate text-xs text-muted-foreground" title={v.proyecto.nombre}>
                        {v.proyecto.codigo} · {v.proyecto.nombre}
                      </span>
                    </TableCell>
                    <TableCell>{v.tecnico.nombre}</TableCell>
                    <TableCell>
                      {sinIniciar(v) ? (
                        <EstadoPunto tono="rojo" className="font-medium text-destructive">
                          Sin iniciar
                        </EstadoPunto>
                      ) : (
                        <EstadoPunto tono={TONO_ESTADO_VISITA[v.estado]}>{NOMBRE_ESTADO_VISITA[v.estado]}</EstadoPunto>
                      )}
                    </TableCell>
                    <TableCell className="pr-0 text-right">
                      {v.estado === 'PROGRAMADA' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFormulario(v);
                          }}
                          className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 opacity-70 transition group-hover:opacity-100 hover:underline"
                        >
                          <CalendarClock className="size-3.5" /> Reprogramar
                        </button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        )}
      </section>
    </>
  );
}
