import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CloudUpload, FileText, Lightbulb, MapPin, Navigation, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ListaCargando } from '@/components/Cargando';
import { EstadoVacio } from '@/components/EstadoVacio';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AvisoDatosLocales } from '@/components/AvisoDatosLocales';
import { EstadoBadge } from '@/components/EstadoBadge';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { useAuth } from '@/hooks/useAuth';
import { useCola } from '@/hooks/useCola';
import { guardarEnCache } from '@/lib/almacen';
import { api } from '@/lib/api';
import { obtenerConRespaldo } from '@/lib/conRespaldo';
import { TONO_ESTADO_VISITA } from '@/lib/estados';
import { cuandoRelativo, diasDesdeHoy, formatoFecha, hoyLocal, partesFecha } from '@/lib/fechas';
import { fechaLegalizacion } from '@/lib/festivos';
import { cn } from '@/lib/utils';
import { NOMBRE_ESTADO_VISITA, NOMBRE_TIPO_VISITA, type EstadoVisita, type VisitaDetalle, type VisitaResumen } from '@/types';

// La lista de la API trae también los datos del registro de cada visita.
type VisitaLista = VisitaResumen &
  Partial<Pick<VisitaDetalle, 'horaFin' | 'latitud' | 'asistentes' | 'actividades' | 'estadoGeneral' | 'conclusion'>>;

const PENDIENTES: EstadoVisita[] = ['PROGRAMADA', 'EN_CURSO', 'PENDIENTE_SINCRONIZACION'];
const fecha = (v: VisitaResumen) => v.fechaProgramada.slice(0, 10);

// Color del punto de cada visita en la ruta.
const PUNTO: Record<EstadoVisita, string> = {
  PROGRAMADA: 'bg-blue-500',
  EN_CURSO: 'bg-amber-500',
  PENDIENTE_SINCRONIZACION: 'bg-violet-500',
  REGISTRADA: 'bg-teal-500',
  REVISADA: 'bg-green-500',
};

// Avance del registro en campo: qué pasos ya están y cuáles faltan.
function avance(v: VisitaLista) {
  const pasos: [string, boolean][] = [
    ['ubicación', v.latitud !== null && v.latitud !== undefined],
    ['asistentes', (v.asistentes?.length ?? 0) > 0],
    ['actividades', Boolean(v.actividades?.trim())],
    ['estado general', Boolean(v.estadoGeneral)],
    ['conclusión', Boolean(v.conclusion?.trim())],
  ];
  return { hechos: pasos.filter(([, ok]) => ok).length, total: pasos.length, faltan: pasos.filter(([, ok]) => !ok).map(([n]) => n) };
}

// Enlace a Google Maps con el municipio del proyecto.
const comoLlegar = (v: VisitaResumen) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.proyecto.municipio}, ${v.proyecto.departamento}, Colombia`)}`;

// Descarga en segundo plano el detalle de cada visita para tenerlo sin conexión.
// Se piden una por una para no saturar una conexión débil.
async function descargarDetalles(visitas: VisitaResumen[]) {
  for (const v of visitas) {
    try {
      await guardarEnCache(`visita:${v.id}`, await api(`/visitas/${v.id}`));
    } catch {
      return; // se perdió la conexión: se intentará de nuevo la próxima vez
    }
  }
}

// Una parada de la ruta: la fecha a la izquierda, el punto sobre la línea y la tarjeta.
function Parada({ v, historial }: { v: VisitaLista; historial: boolean }) {
  const { dia, mes, diaSemana } = partesFecha(v.fechaProgramada);
  const enCurso = v.estado === 'EN_CURSO' || v.estado === 'PENDIENTE_SINCRONIZACION';
  const sinIniciar = v.estado === 'PROGRAMADA' && diasDesdeHoy(v.fechaProgramada) < 0;
  const progreso = enCurso ? avance(v) : null;

  return (
    <li className="relative grid grid-cols-[3.5rem_1fr] gap-4 sm:grid-cols-[5.5rem_1fr] sm:gap-6">
      <div className="pt-4 text-right leading-tight">
        <span className="text-[11px] text-muted-foreground uppercase">
          {diaSemana} · {mes}
        </span>
        <span className="block font-heading text-2xl font-bold">{dia}</span>
        <span className="hidden text-[11px] text-muted-foreground sm:block">{cuandoRelativo(v.fechaProgramada)}</span>
      </div>
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-5 left-[calc(3.5rem+0.5rem)] size-4 -translate-x-1/2 rounded-full border-[3px] border-background ring-1 ring-foreground/20 sm:left-[calc(5.5rem+0.75rem)]',
          PUNTO[v.estado],
        )}
      />
      <Card size="sm" className="elevable ml-3 sm:ml-4">
        <CardContent className="grid gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                {v.codigo} · {NOMBRE_TIPO_VISITA[v.tipo]}
              </p>
              <Link to={`/visitas/${v.id}`} className="mt-0.5 block font-semibold hover:underline">
                {v.proyecto.codigo} · {v.proyecto.nombre}
              </Link>
              <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="size-3.5" /> {v.proyecto.municipio}, {v.proyecto.departamento}
              </p>
            </div>
            <EstadoBadge tono={TONO_ESTADO_VISITA[v.estado]}>{NOMBRE_ESTADO_VISITA[v.estado]}</EstadoBadge>
          </div>

          {sinIniciar && (
            <p className="text-sm font-medium text-destructive">
              Sin iniciar · {cuandoRelativo(v.fechaProgramada).toLowerCase()}
            </p>
          )}

          {progreso && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-48 flex-1">
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-amber-500"
                    style={{ width: `${(progreso.hechos / progreso.total) * 100}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Registro {progreso.hechos}/{progreso.total}
                  {progreso.faltan.length > 0 && ` · faltan ${progreso.faltan.join(', ')}`}
                </p>
              </div>
              <Button asChild>
                <Link to={`/visitas/${v.id}`}>
                  <Play /> Continuar registro
                </Link>
              </Button>
            </div>
          )}

          {v.estado === 'PROGRAMADA' && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link to={`/visitas/${v.id}`}>Ver detalle</Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={comoLlegar(v)} target="_blank" rel="noreferrer">
                  <Navigation /> Cómo llegar
                </a>
              </Button>
            </div>
          )}

          {historial && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link to={`/visitas/${v.id}/informe`}>
                  <FileText /> Informe de comisión
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </li>
  );
}

// Marca de "hoy" sobre la ruta.
function MarcaHoy() {
  const hoy = hoyLocal();
  return (
    <li aria-label="Hoy" className="relative grid grid-cols-[3.5rem_1fr] items-center gap-4 sm:grid-cols-[5.5rem_1fr] sm:gap-6">
      <span className="text-right text-[11px] font-extrabold text-primary uppercase">
        Hoy · {formatoFecha(hoy).slice(0, 5)}
      </span>
      <span className="h-0.5 rounded-full bg-primary" />
    </li>
  );
}

// Pantalla de inicio del técnico: sus visitas como una ruta en el tiempo.
export function MisVisitasPage() {
  const { usuario } = useAuth();
  const [visitas, setVisitas] = useState<VisitaLista[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [pestana, setPestana] = useState<'pendientes' | 'historial'>('pendientes');

  // La API devuelve solo las visitas del técnico (RN-02). Con conexión se guarda una copia;
  // sin conexión se usa la copia.
  const usuarioId = usuario?.id;
  const { ultimaSincronizacion, pendientes: porSincronizar } = useCola(); // recarga al terminar de sincronizar
  useEffect(() => {
    obtenerConRespaldo<VisitaLista[]>('/visitas', `misVisitas:${usuarioId}`)
      .then((resultado) => {
        setVisitas(resultado.datos);
        setGuardadoEn(resultado.guardadoEn);
        if (resultado.guardadoEn === null) void descargarDetalles(resultado.datos);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar tus visitas'))
      .finally(() => setCargando(false));
  }, [usuarioId, ultimaSincronizacion]);

  const hoy = hoyLocal();
  // Pendientes: de la más antigua a la más lejana. Historial: la más reciente primero.
  const pendientes = visitas.filter((v) => PENDIENTES.includes(v.estado));
  const historial = visitas.filter((v) => !PENDIENTES.includes(v.estado)).reverse();
  const deHoy = pendientes.filter((v) => fecha(v) === hoy).length;
  const proximas = pendientes.filter((v) => fecha(v) > hoy).length;
  const porTerminar = visitas.filter((v) => v.estado === 'EN_CURSO' || v.estado === 'PENDIENTE_SINCRONIZACION').length;
  // Informes de comisión aún sin aprobar, con su fecha límite de legalización.
  const porLegalizar = visitas
    .filter((v) => v.estado === 'REGISTRADA' && v.horaFin)
    .map((v) => ({ v, limite: fechaLegalizacion(v.horaFin ?? null)! }))
    .sort((a, b) => a.limite.localeCompare(b.limite));

  const lista = pestana === 'pendientes' ? pendientes : historial;
  // Posición de la marca de hoy: antes de la primera visita de hoy en adelante.
  const posicionHoy = pestana === 'pendientes' ? lista.findIndex((v) => fecha(v) >= hoy) : -1;

  return (
    <>
      <PageHeader
        titulo="Mis visitas"
        descripcion={`${usuario?.nombre ?? ''} · tus visitas en orden, de la más antigua pendiente a la más lejana.`}
        acciones={
          porSincronizar > 0 && (
            <Button variant="outline" asChild className="border-solar/60 bg-solar/15 hover:bg-solar/25">
              <Link to="/sincronizacion">
                <CloudUpload /> {porSincronizar} por sincronizar
              </Link>
            </Button>
          )
        }
      />

      {guardadoEn && <AvisoDatosLocales guardadoEn={guardadoEn} />}
      {error && <MensajeError>{error}</MensajeError>}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-5">
          {/* Pendientes / Historial */}
          <div role="tablist" className="inline-flex w-fit rounded-xl bg-muted p-1">
            {(
              [
                ['pendientes', 'Pendientes', pendientes.length],
                ['historial', 'Historial', historial.length],
              ] as const
            ).map(([valor, texto, n]) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={pestana === valor}
                onClick={() => setPestana(valor)}
                className={cn(
                  'rounded-lg px-4 py-1.5 text-sm transition-colors',
                  pestana === valor ? 'bg-card font-semibold shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {texto} · <span className="tabular-nums">{n}</span>
              </button>
            ))}
          </div>

          {cargando ? (
            <ListaCargando texto="Cargando tus visitas…" />
          ) : lista.length === 0 ? (
            <EstadoVacio
              ilustracion={pestana === 'pendientes' ? 'calendario' : 'carpeta'}
              titulo={pestana === 'pendientes' ? 'No tienes visitas pendientes' : 'Aún no tienes visitas registradas'}
              descripcion={
                pestana === 'pendientes'
                  ? 'Cuando el coordinador te programe una, aparecerá aquí con fecha y ubicación.'
                  : 'Las visitas que finalices quedarán en este historial.'
              }
            />
          ) : (
            // La ruta: una línea punteada ámbar une las visitas en orden de fecha
            <ol className="relative grid gap-4 before:absolute before:top-4 before:bottom-4 before:left-[calc(3.5rem+0.5rem)] before:border-l-2 before:border-dashed before:border-solar sm:before:left-[calc(5.5rem+0.75rem)]">
              {lista.map((v, i) => (
                <Fragment key={v.id}>
                  {i === posicionHoy && <MarcaHoy />}
                  <Parada v={v} historial={pestana === 'historial'} />
                </Fragment>
              ))}
              {pestana === 'pendientes' && posicionHoy === -1 && <MarcaHoy />}
            </ol>
          )}
        </div>

        {/* Resumen */}
        <aside className="grid gap-4 lg:sticky lg:top-20">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['Hoy', deHoy, false],
                ['Próximas', proximas, false],
                ['Por terminar', porTerminar, porTerminar > 0],
              ] as const
            ).map(([etiqueta, valor, alerta]) => (
              <Card key={etiqueta} size="sm" className="text-center">
                <CardContent className="px-2">
                  <p className={cn('font-heading text-2xl leading-none font-bold tabular-nums', alerta && 'text-amber-600')}>
                    {valor}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{etiqueta}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card size="sm">
            <CardHeader>
              <CardTitle className="text-sm font-bold">Por legalizar</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1">
              {porLegalizar.length === 0 ? (
                <p className="text-sm text-muted-foreground">No tienes informes pendientes.</p>
              ) : (
                porLegalizar.map(({ v, limite }) => (
                  <Link
                    key={v.id}
                    to={`/visitas/${v.id}/informe`}
                    className="-mx-2 flex items-center justify-between gap-2 rounded-lg px-2 py-2 transition-colors hover:bg-muted"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {v.codigo} · {v.proyecto.municipio}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Informe de comisión · {limite < hoy ? 'venció' : 'hasta'} el {formatoFecha(limite).slice(0, 5)}
                      </span>
                    </span>
                    {limite < hoy && <EstadoBadge tono="rojo">Vencido</EstadoBadge>}
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <div className="rounded-xl bg-accent/60 p-4 text-sm">
            <p className="inline-flex items-center gap-1.5 font-semibold">
              <Lightbulb className="size-4 text-solar" /> Antes de salir a campo
            </p>
            <p className="mt-1 text-muted-foreground">
              Abre tus visitas con señal para que queden guardadas en el equipo y puedas trabajar sin conexión.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
