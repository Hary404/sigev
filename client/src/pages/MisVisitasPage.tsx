import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  CalendarClock,
  CalendarPlus,
  CircleCheck,
  CloudCheck,
  CloudDownload,
  CloudOff,
  CloudUpload,
  FileText,
  Navigation,
  Play,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CalendarioVisitas } from '@/components/CalendarioVisitas';
import { ListaCargando } from '@/components/Cargando';
import { EstadoVacio } from '@/components/EstadoVacio';
import { AvisoDatosLocales } from '@/components/AvisoDatosLocales';
import { Cifras, EnlaceFlecha, Encabezado, EstadoPunto } from '@/components/Editorial';
import { MensajeError } from '@/components/MensajeError';
import { useAuth } from '@/hooks/useAuth';
import { useCola } from '@/hooks/useCola';
import { useEnLinea } from '@/hooks/useEnLinea';
import { guardarEnCache, leerDeCache } from '@/lib/almacen';
import { avisar } from '@/lib/avisos';
import { api } from '@/lib/api';
import { obtenerConRespaldo } from '@/lib/conRespaldo';
import { TONO_ESTADO_VISITA } from '@/lib/estados';
import { cuandoRelativo, diasDesdeHoy, formatoFecha, hoyLocal, partesFecha } from '@/lib/fechas';
import { fechaLegalizacion } from '@/lib/festivos';
import { haceCuanto, saludo } from '@/lib/tiempo';
import { cn } from '@/lib/utils';
import {
  NOMBRE_ESTADO_VISITA,
  NOMBRE_TIPO_VISITA,
  type EstadoVisita,
  type Novedad,
  type VisitaDetalle,
  type VisitaResumen,
} from '@/types';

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

// Descarga el detalle de cada visita para tenerlo sin conexión (incluye lo pendiente del proyecto).
// Se piden una por una para no saturar una conexión débil. Devuelve cuántas quedaron guardadas.
async function descargarDetalles(visitas: VisitaResumen[], alGuardar?: (id: string) => void): Promise<number> {
  let guardadas = 0;
  for (const v of visitas) {
    try {
      await guardarEnCache(`visita:${v.id}`, await api(`/visitas/${v.id}`));
      guardadas++;
      alGuardar?.(v.id);
    } catch {
      break; // se perdió la conexión: se intentará de nuevo la próxima vez
    }
  }
  return guardadas;
}

// Visitas cuyo detalle ya está guardado en el equipo (se pueden abrir sin señal).
async function revisarGuardadas(visitas: VisitaResumen[]): Promise<Set<string>> {
  const guardadas = new Set<string>();
  for (const v of visitas) {
    if (await leerDeCache(`visita:${v.id}`).catch(() => null)) guardadas.add(v.id);
  }
  return guardadas;
}

// Texto de cada novedad.
function textoNovedad(n: Novedad): { quien: string; accion: string } {
  const quien = n.quien ?? 'La coordinación';
  const dia = formatoFecha(n.visita.fechaProgramada).slice(0, 5);
  if (n.tipo === 'ASIGNADA') return { quien, accion: `te asignó ${n.visita.codigo} en ${n.visita.municipio} para el ${dia}` };
  if (n.tipo === 'REPROGRAMADA') return { quien, accion: `reprogramó ${n.visita.codigo} (${n.visita.municipio}) para el ${dia}` };
  return { quien, accion: `revisó tu registro de ${n.visita.codigo} (${n.visita.municipio})` };
}
const ICONO_NOVEDAD = { ASIGNADA: CalendarPlus, REPROGRAMADA: CalendarClock, REVISADA: CircleCheck } as const;

// Una parada de la ruta: la fecha a la izquierda, el punto sobre la línea y la visita (sin caja).
function Parada({ v, historial, guardada }: { v: VisitaLista; historial: boolean; guardada?: boolean }) {
  const { dia, mes, diaSemana } = partesFecha(v.fechaProgramada);
  const enCurso = v.estado === 'EN_CURSO' || v.estado === 'PENDIENTE_SINCRONIZACION';
  const sinIniciar = v.estado === 'PROGRAMADA' && diasDesdeHoy(v.fechaProgramada) < 0;
  const esHoy = fecha(v) === hoyLocal();
  const progreso = enCurso ? avance(v) : null;

  return (
    <li className="relative grid grid-cols-[3.25rem_1fr] gap-5 sm:grid-cols-[5rem_1fr] sm:gap-8">
      <div className="pt-0.5 text-right leading-tight">
        <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {diaSemana} · {mes}
        </span>
        <span className={cn('block font-heading text-3xl font-extrabold tabular-nums', esHoy && 'text-primary')}>{dia}</span>
        <span className="hidden text-xs text-muted-foreground sm:block">{cuandoRelativo(v.fechaProgramada)}</span>
      </div>
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-2 left-[calc(3.25rem+0.625rem)] size-3 -translate-x-1/2 rounded-full ring-4 ring-background sm:left-[calc(5rem+1rem)]',
          sinIniciar ? 'bg-destructive' : PUNTO[v.estado],
          enCurso && 'latido',
        )}
      />

      <div className="grid gap-3 border-b pb-7 pl-2 sm:pl-3">
        <div className="grid gap-1">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>
              {v.codigo} · {NOMBRE_TIPO_VISITA[v.tipo]}
            </span>
            {sinIniciar ? (
              <EstadoPunto tono="rojo" className="font-medium text-destructive">
                Sin iniciar · {cuandoRelativo(v.fechaProgramada).toLowerCase()}
              </EstadoPunto>
            ) : (
              <EstadoPunto tono={TONO_ESTADO_VISITA[v.estado]} className="text-foreground">
                {NOMBRE_ESTADO_VISITA[v.estado]}
              </EstadoPunto>
            )}
          </p>
          <Link to={`/visitas/${v.id}`} className="text-lg leading-snug font-semibold text-balance underline-offset-4 hover:underline">
            {v.proyecto.nombre}
          </Link>
          <p className="text-sm text-muted-foreground">
            {v.proyecto.municipio}, {v.proyecto.departamento} · {v.proyecto.codigo}
          </p>
          {!historial && guardada !== undefined && (
            <p className={cn('inline-flex items-center gap-1.5 text-xs', guardada ? 'text-success' : 'text-muted-foreground')}>
              {guardada ? <CloudCheck className="size-3.5" /> : <CloudOff className="size-3.5" />}
              {guardada ? 'Disponible sin señal' : 'Aún no está guardada en el equipo'}
            </p>
          )}
        </div>

        {progreso && (
          <div className="grid max-w-md gap-1.5">
            <div className="flex gap-1" aria-label={`Registro ${progreso.hechos} de ${progreso.total}`}>
              {Array.from({ length: progreso.total }, (_, i) => (
                <span key={i} className={cn('h-1 flex-1 rounded-full', i < progreso.hechos ? 'bg-amber-500' : 'bg-muted')} />
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Registro {progreso.hechos} de {progreso.total}
              {progreso.faltan.length > 0 ? ` · falta ${progreso.faltan.join(', ')}` : ' · listo para finalizar'}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {progreso && (
            <Button asChild>
              <Link to={`/visitas/${v.id}`}>
                <Play /> Continuar registro
              </Link>
            </Button>
          )}
          {v.estado === 'PROGRAMADA' && (
            <>
              {(esHoy || sinIniciar) && (
                <Button asChild>
                  <Link to={`/visitas/${v.id}`}>
                    <Play /> Abrir e iniciar
                  </Link>
                </Button>
              )}
              {!esHoy && !sinIniciar && <EnlaceFlecha to={`/visitas/${v.id}`}>Ver detalle</EnlaceFlecha>}
              <a
                href={comoLlegar(v)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                <Navigation className="size-3.5" /> Cómo llegar
              </a>
            </>
          )}
          {historial && (
            <>
              <EnlaceFlecha to={`/visitas/${v.id}`}>Ver registro</EnlaceFlecha>
              <Link
                to={`/visitas/${v.id}/informe`}
                className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                <FileText className="size-3.5" /> Informe de comisión
              </Link>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

// Marca de "hoy" sobre la ruta.
function MarcaHoy() {
  return (
    <li aria-label="Hoy" className="relative grid grid-cols-[3.25rem_1fr] items-center gap-5 sm:grid-cols-[5rem_1fr] sm:gap-8">
      <span className="text-right text-[11px] font-bold tracking-[0.12em] text-primary uppercase">Hoy</span>
      <span className="h-px bg-primary" />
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
  const [pestana, setPestana] = useState<'pendientes' | 'historial' | 'calendario'>('pendientes');
  const enLinea = useEnLinea();
  // Visitas guardadas en el equipo y avance de "Preparar para campo".
  const [guardadas, setGuardadas] = useState<Set<string>>(new Set());
  const [preparando, setPreparando] = useState<{ hechas: number; total: number } | null>(null);
  // Novedades y desde cuándo ya se habían visto (se recuerda en este navegador).
  const [novedades, setNovedades] = useState<Novedad[]>([]);
  const [verTodas, setVerTodas] = useState(false);
  const claveVistas = `sigev.novedadesVistas.${usuario?.id ?? ''}`;
  const [vistasHasta] = useState<string>(() => {
    try {
      return localStorage.getItem(claveVistas) ?? '';
    } catch {
      return '';
    }
  });

  // La API devuelve solo las visitas del técnico (RN-02). Con conexión se guarda una copia;
  // sin conexión se usa la copia.
  const usuarioId = usuario?.id;
  const { ultimaSincronizacion, pendientes: porSincronizar } = useCola(); // recarga al terminar de sincronizar
  useEffect(() => {
    obtenerConRespaldo<VisitaLista[]>('/visitas', `misVisitas:${usuarioId}`)
      .then((resultado) => {
        setVisitas(resultado.datos);
        setGuardadoEn(resultado.guardadoEn);
        const porHacer = resultado.datos.filter((v) => PENDIENTES.includes(v.estado));
        void revisarGuardadas(porHacer).then(setGuardadas);
        // Con señal, se guardan solas en segundo plano.
        if (resultado.guardadoEn === null)
          void descargarDetalles(porHacer, (id) => setGuardadas((g) => new Set(g).add(id)));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar tus visitas'))
      .finally(() => setCargando(false));
  }, [usuarioId, ultimaSincronizacion]);

  // Novedades del coordinador (también quedan guardadas para verlas sin señal).
  useEffect(() => {
    obtenerConRespaldo<Novedad[]>('/visitas/novedades', `novedades:${usuarioId}`)
      .then((r) => {
        setNovedades(r.datos);
        try {
          localStorage.setItem(claveVistas, new Date().toISOString());
        } catch {
          // sin almacenamiento local: solo no se marcarán como vistas
        }
      })
      .catch(() => setNovedades([]));
  }, [usuarioId, claveVistas]);

  // Descarga todas las visitas pendientes para trabajar sin señal.
  async function prepararParaCampo() {
    const porHacer = visitas.filter((v) => PENDIENTES.includes(v.estado));
    setPreparando({ hechas: 0, total: porHacer.length });
    const listas = await descargarDetalles(porHacer, (id) => {
      setGuardadas((g) => new Set(g).add(id));
      setPreparando((p) => (p ? { ...p, hechas: p.hechas + 1 } : p));
    });
    setPreparando(null);
    if (listas === porHacer.length) avisar.exito('Listo para campo', `${listas} ${listas === 1 ? 'visita queda' : 'visitas quedan'} disponibles sin señal.`);
    else avisar.error('No se pudieron guardar todas', `Se guardaron ${listas} de ${porHacer.length}. Busca mejor señal e inténtalo de nuevo.`);
  }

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

  const primerNombre = usuario?.nombre.split(' ')[0] ?? '';
  const fechaHoy = new Date(`${hoy}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  const sinIniciar = pendientes.filter((v) => v.estado === 'PROGRAMADA' && fecha(v) < hoy).length;
  const vencidos = porLegalizar.filter(({ limite }) => limite < hoy).length;
  const nuevas = novedades.filter((n) => n.fecha > vistasHasta).length;
  const pendientesGuardadas = pendientes.filter((v) => guardadas.has(v.id)).length;
  const partes = [
    nuevas > 0 && `tienes ${nuevas === 1 ? 'una novedad' : `${nuevas} novedades`} de la coordinación`,
    deHoy > 0 && `hoy tienes ${deHoy === 1 ? 'una visita' : `${deHoy} visitas`}`,
    porTerminar > 0 && `${porTerminar === 1 ? 'un registro' : `${porTerminar} registros`} por terminar`,
    sinIniciar > 0 && `${sinIniciar === 1 ? 'una visita atrasada' : `${sinIniciar} visitas atrasadas`}`,
    vencidos > 0 && `${vencidos === 1 ? 'un informe' : `${vencidos} informes`} por legalizar fuera de plazo`,
  ].filter(Boolean) as string[];
  const frase = partes.length
    ? `${partes.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`
    : proximas > 0
      ? `No tienes nada pendiente para hoy. Tu próxima visita es ${cuandoRelativo(pendientes.find((v) => fecha(v) > hoy)!.fechaProgramada).toLowerCase()}.`
      : 'Estás al día: no tienes visitas pendientes.';

  return (
    <>
      {/* Encabezado: fecha, saludo, resumen del día y cifras */}
      <header className="grid gap-6 pt-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground first-letter:uppercase">{fechaHoy}</p>
            <h1 className="mt-1 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">
              {saludo()}, {primerNombre}.
            </h1>
            <p className="mt-3 max-w-[52ch] text-lg leading-relaxed text-muted-foreground first-letter:uppercase">{frase}</p>
          </div>
          {porSincronizar > 0 && (
            <Link
              to="/sincronizacion"
              className="inline-flex items-center gap-2 text-sm font-medium text-amber-700 underline-offset-4 hover:underline dark:text-solar"
            >
              <CloudUpload className="size-4" /> {porSincronizar} {porSincronizar === 1 ? 'registro' : 'registros'} por sincronizar
            </Link>
          )}
        </div>
        <Cifras
          items={[
            { n: deHoy, texto: 'para hoy' },
            { n: porTerminar, texto: 'por terminar' },
            { n: proximas, texto: 'próximas' },
            { n: porLegalizar.length, texto: 'por legalizar', rojo: vencidos > 0 },
          ]}
        />
      </header>

      {guardadoEn && <AvisoDatosLocales guardadoEn={guardadoEn} />}
      {error && <MensajeError>{error}</MensajeError>}

      <div className="mt-4 grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-14">
        <section className="grid min-w-0 gap-7">
          {/* Pendientes / Historial: pestañas de texto subrayadas */}
          <div role="tablist" className="flex gap-6 border-b">
            {(
              [
                ['pendientes', 'Pendientes', pendientes.length],
                ['historial', 'Historial', historial.length],
                ['calendario', 'Calendario', null],
              ] as const
            ).map(([valor, texto, n]) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={pestana === valor}
                onClick={() => setPestana(valor)}
                className={cn(
                  '-mb-px border-b-2 pb-2 text-sm transition-colors',
                  pestana === valor ? 'border-foreground font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {texto} {n !== null && <span className="tabular-nums opacity-60">{n}</span>}
              </button>
            ))}
          </div>

          {cargando ? (
            <ListaCargando texto="Cargando tus visitas…" />
          ) : pestana === 'calendario' ? (
            // Todas sus visitas (pendientes e historial) en el calendario del mes
            <CalendarioVisitas visitas={visitas} />
          ) : lista.length === 0 ? (
            <EstadoVacio
              ilustracion={pestana === 'pendientes' ? 'calendario' : 'carpeta'}
              borde={false}
              titulo={pestana === 'pendientes' ? 'No tienes visitas pendientes' : 'Aún no tienes visitas registradas'}
              descripcion={
                pestana === 'pendientes'
                  ? 'Cuando el coordinador te programe una, aparecerá aquí con fecha y ubicación.'
                  : 'Las visitas que finalices quedarán en este historial.'
              }
            />
          ) : (
            // La ruta: una línea fina une las visitas en orden de fecha
            <ol
              key={pestana}
              className="relative grid gap-7 before:absolute before:top-3 before:bottom-3 before:left-[calc(3.25rem+0.625rem)] before:w-px before:bg-border sm:before:left-[calc(5rem+1rem)]"
            >
              {lista.map((v, i) => (
                <Fragment key={v.id}>
                  {i === posicionHoy && <MarcaHoy />}
                  <Parada v={v} historial={pestana === 'historial'} guardada={guardadas.has(v.id)} />
                </Fragment>
              ))}
              {pestana === 'pendientes' && posicionHoy === -1 && <MarcaHoy />}
            </ol>
          )}
        </section>

        {/* Columna lateral */}
        <aside className="grid gap-10 lg:sticky lg:top-20">
          {/* Novedades de la coordinación */}
          <section className="grid gap-3">
            <Encabezado
              titulo="Novedades"
              extra={nuevas > 0 && <span className="text-xs font-semibold text-primary">{nuevas} {nuevas === 1 ? 'nueva' : 'nuevas'}</span>}
            />
            {novedades.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin cambios en tus visitas en los últimos 30 días.</p>
            ) : (
              <ul className="grid gap-3.5">
                {(verTodas ? novedades : novedades.slice(0, 4)).map((n) => {
                  const Icono = ICONO_NOVEDAD[n.tipo];
                  const { quien, accion } = textoNovedad(n);
                  const esNueva = n.fecha > vistasHasta;
                  return (
                    <li key={n.id}>
                      <Link to={`/visitas/${n.visita.id}`} className="group grid grid-cols-[1rem_1fr] gap-2.5 text-sm">
                        <Icono className={cn('mt-0.5 size-4', esNueva ? 'text-primary' : 'text-muted-foreground')} />
                        <span>
                          <span className={cn('leading-snug group-hover:underline group-hover:underline-offset-4', esNueva && 'font-medium')}>
                            <span className="font-semibold">{quien}</span> {accion}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {haceCuanto(n.fecha)}
                            {esNueva && <span className="ml-2 font-semibold text-primary">· nueva</span>}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            {novedades.length > 4 && (
              <button
                type="button"
                onClick={() => setVerTodas((t) => !t)}
                className="w-fit text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {verTodas ? 'Ver menos' : `Ver las ${novedades.length}`}
              </button>
            )}
          </section>

          {/* Trabajo sin señal */}
          <section className="grid gap-3">
            <Encabezado
              titulo="Trabajo sin señal"
              extra={
                pendientes.length > 0 && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {pendientesGuardadas}/{pendientes.length} listas
                  </span>
                )
              }
            />
            {pendientes.length === 0 ? (
              <p className="text-sm text-muted-foreground">No tienes visitas pendientes para preparar.</p>
            ) : (
              <>
                <div className="flex gap-1" aria-hidden="true">
                  {pendientes.map((v) => (
                    <span key={v.id} className={cn('h-1 flex-1 rounded-full', guardadas.has(v.id) ? 'bg-success' : 'bg-muted')} />
                  ))}
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {pendientesGuardadas === pendientes.length
                    ? 'Todas tus visitas pendientes están guardadas en el equipo. Puedes registrar en campo sin señal.'
                    : 'Guarda tus visitas en el equipo antes de salir, para poder abrirlas y registrar sin señal.'}
                </p>
                <Button
                  variant={pendientesGuardadas === pendientes.length ? 'outline' : 'default'}
                  disabled={!enLinea || preparando !== null}
                  onClick={() => void prepararParaCampo()}
                  className="w-fit"
                >
                  <CloudDownload />
                  {preparando
                    ? `Guardando ${preparando.hechas} de ${preparando.total}…`
                    : pendientesGuardadas === pendientes.length
                      ? 'Actualizar copia'
                      : 'Preparar para campo'}
                </Button>
                {!enLinea && <p className="text-xs text-muted-foreground">Necesitas señal para descargar.</p>}
              </>
            )}
          </section>

          <section className="grid gap-3">
            <Encabezado titulo="Informes por legalizar" />
            {porLegalizar.length === 0 ? (
              <p className="text-sm text-muted-foreground">No tienes informes pendientes.</p>
            ) : (
              <ul className="divide-y divide-border/70">
                {porLegalizar.map(({ v, limite }) => (
                  <li key={v.id}>
                    <Link to={`/visitas/${v.id}/informe`} className="group grid gap-0.5 py-3">
                      <span className="font-medium underline-offset-4 group-hover:underline">
                        {v.proyecto.municipio} · {v.codigo}
                      </span>
                      <span className={cn('text-sm', limite < hoy ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                        {limite < hoy ? 'Venció' : 'Plazo hasta'} el {formatoFecha(limite)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">El plazo es de 3 días hábiles después de terminar la visita.</p>
          </section>

        </aside>
      </div>
    </>
  );
}
