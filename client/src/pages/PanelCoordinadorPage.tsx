import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PanelCargando } from '@/components/Cargando';
import { DetallePanel, type TipoDetalle } from '@/components/DetallePanel';
import { Cifras, EnlaceFlecha, Encabezado } from '@/components/Editorial';
import { MensajeError } from '@/components/MensajeError';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { cuandoRelativo, diasDesdeHoy, formatoFecha, hoyLocal, horaCorta } from '@/lib/fechas';
import { saludo } from '@/lib/tiempo';
import { cn } from '@/lib/utils';
import { NOMBRE_CATEGORIA, NOMBRE_ESTADO_VISITA, type EstadoVisita, type Resumen } from '@/types';

const ESTADOS = Object.keys(NOMBRE_ESTADO_VISITA) as EstadoVisita[];

// Color de cada estado de visita: fondo (puntos, leyenda) y trazo (anillo).
const COLOR: Record<EstadoVisita, { fondo: string; trazo: string }> = {
  PROGRAMADA: { fondo: 'bg-blue-500', trazo: 'stroke-blue-500' },
  EN_CURSO: { fondo: 'bg-amber-500', trazo: 'stroke-amber-500' },
  PENDIENTE_SINCRONIZACION: { fondo: 'bg-violet-500', trazo: 'stroke-violet-500' },
  REGISTRADA: { fondo: 'bg-teal-500', trazo: 'stroke-teal-500' },
  REVISADA: { fondo: 'bg-green-500', trazo: 'stroke-green-500' },
};

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

// ---------- Agenda de hoy ----------

function AgendaHoy({ resumen }: { resumen: Resumen }) {
  const siguiente = resumen.proximas.find((v) => diasDesdeHoy(v.fechaProgramada) > 0);

  return (
    <section className="grid content-start gap-4">
      <Encabezado titulo="Agenda de hoy" extra={<span className="text-xs text-muted-foreground">{plural(resumen.hoy.length, 'visita', 'visitas')}</span>} />
      {resumen.hoy.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Hoy no hay visitas en campo.
          {siguiente && (
            <>
              {' '}
              La próxima es{' '}
              <Link to={`/visitas/${siguiente.id}`} className="font-medium text-foreground underline-offset-4 hover:underline">
                {siguiente.codigo} en {siguiente.proyecto.municipio}
              </Link>
              , {cuandoRelativo(siguiente.fechaProgramada).toLowerCase()}.
            </>
          )}
        </p>
      ) : (
        <ol className="relative grid gap-5 before:absolute before:top-2 before:bottom-2 before:left-[4.6rem] before:w-px before:bg-border">
          {resumen.hoy.map((v) => {
            const enCurso = v.estado === 'EN_CURSO' || v.estado === 'PENDIENTE_SINCRONIZACION';
            const terminada = v.estado === 'REGISTRADA' || v.estado === 'REVISADA';
            return (
              <li key={v.id}>
                <Link to={`/visitas/${v.id}`} className="group grid grid-cols-[4rem_0.6rem_1fr] items-baseline gap-3">
                  <span className="text-right text-sm text-muted-foreground tabular-nums">
                    {v.horaInicio ? horaCorta(v.horaInicio) : 'sin hora'}
                  </span>
                  <span
                    className={cn(
                      'relative top-0.5 size-2.5 rounded-full bg-background ring-2',
                      enCurso ? 'latido bg-solar ring-solar' : terminada ? 'bg-success ring-success' : 'ring-muted-foreground/40',
                    )}
                  />
                  <span className="min-w-0">
                    <span className="block font-medium group-hover:underline group-hover:underline-offset-4">
                      {v.proyecto.municipio} <span className="font-normal text-muted-foreground">· {v.codigo}</span>
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {v.tecnico.nombre} —{' '}
                      {enCurso ? (
                        <span className="font-medium text-amber-700 dark:text-solar">en campo ahora</span>
                      ) : terminada ? (
                        `terminó${v.horaFin ? ` a las ${horaCorta(v.horaFin)}` : ''}`
                      ) : (
                        'aún no inicia'
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// ---------- Requiere tu atención ----------

type Pestana = 'todo' | 'revisar' | 'vencidos' | 'observaciones';

interface ItemAtencion {
  id: string;
  tipo: Exclude<Pestana, 'todo'>;
  marca: string; // color del punto
  titulo: string;
  detalle: string;
  cuando?: string;
  accion: string;
  visitaId: string;
}

function gruposAtencion(r: Resumen): { tipo: Exclude<Pestana, 'todo'>; titulo: string; items: ItemAtencion[] }[] {
  const vencidos: ItemAtencion[] = [
    ...r.atrasadas.map((v) => ({
      id: `a-${v.id}`,
      tipo: 'vencidos' as const,
      marca: 'bg-destructive',
      titulo: `${v.proyecto.municipio}: la visita ${v.codigo} nunca se inició`,
      detalle: `${v.tecnico.nombre} · programada para el ${formatoFecha(v.fechaProgramada)}`,
      cuando: cuandoRelativo(v.fechaProgramada),
      accion: 'Reprogramar',
      visitaId: v.id,
    })),
    ...r.vencidos.map((c) => ({
      id: `c-${c.id}`,
      tipo: 'vencidos' as const,
      marca: 'bg-destructive',
      titulo: c.accion,
      detalle: `Compromiso de ${c.responsable} · ${c.visita.codigo}, ${c.visita.proyecto.municipio}`,
      cuando: `venció el ${formatoFecha(c.fechaLimite)}`,
      accion: 'Hacer seguimiento',
      visitaId: c.visita.id,
    })),
  ];
  const revisar: ItemAtencion[] = r.porRevisar.map((v) => ({
    id: `r-${v.id}`,
    tipo: 'revisar',
    marca: 'bg-primary',
    titulo: `${v.proyecto.municipio} · ${v.codigo}`,
    detalle: `Registrada por ${v.tecnico.nombre}`,
    cuando: `visita del ${formatoFecha(v.fechaProgramada)}`,
    accion: 'Revisar',
    visitaId: v.id,
  }));
  const observaciones: ItemAtencion[] = r.observacionesPrioritarias.map((o) => ({
    id: `o-${o.id}`,
    tipo: 'observaciones',
    marca: o.importancia === 'ALTA' ? 'bg-amber-500' : o.importancia === 'MEDIA' ? 'bg-amber-300' : 'bg-muted-foreground/40',
    titulo: o.descripcion,
    detalle: `${NOMBRE_CATEGORIA[o.categoria]} · ${o.visita.codigo}, ${o.visita.proyecto.municipio}`,
    cuando: o.importancia === 'ALTA' ? 'importancia alta' : o.importancia === 'MEDIA' ? 'importancia media' : 'importancia baja',
    accion: 'Ver',
    visitaId: o.visita.id,
  }));
  return [
    { tipo: 'vencidos', titulo: 'Atrasado', items: vencidos },
    { tipo: 'revisar', titulo: 'Espera tu revisión', items: revisar },
    { tipo: 'observaciones', titulo: 'Observaciones abiertas', items: observaciones },
  ];
}

function FilaAtencion({ item, indice }: { item: ItemAtencion; indice: number }) {
  return (
    <li className="animar-entrada" style={{ animationDelay: `${Math.min(indice, 8) * 30}ms` }}>
      <Link
        to={`/visitas/${item.visitaId}`}
        className="group -mx-3 grid grid-cols-[0.5rem_1fr_auto] items-baseline gap-x-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/60"
      >
        <span className={cn('relative -top-px size-2 rounded-full', item.marca)} />
        <span className="min-w-0">
          <span className="block leading-snug font-medium text-pretty">{item.titulo}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {item.detalle}
            {item.cuando && <span className="whitespace-nowrap"> · {item.cuando}</span>}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap text-primary opacity-70 transition group-hover:opacity-100">
          {item.accion}
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>
    </li>
  );
}

function Atencion({
  resumen,
  pestana,
  onPestana,
  onVerTodo,
}: {
  resumen: Resumen;
  pestana: Pestana;
  onPestana: (p: Pestana) => void;
  onVerTodo: (p: Pestana) => void;
}) {
  const grupos = gruposAtencion(resumen);
  const total = grupos.reduce((s, g) => s + g.items.length, 0);
  const cuenta = (p: Pestana) => (p === 'todo' ? total : (grupos.find((g) => g.tipo === p)?.items.length ?? 0));
  const PESTANAS: [Pestana, string][] = [
    ['todo', 'Todo'],
    ['vencidos', 'Atrasado'],
    ['revisar', 'Por revisar'],
    ['observaciones', 'Observaciones'],
  ];
  const visibles = pestana === 'todo' ? grupos.filter((g) => g.items.length > 0) : grupos.filter((g) => g.tipo === pestana);
  // En "Todo" cada grupo muestra solo sus primeros elementos.
  const limite = pestana === 'todo' ? 3 : 50;
  let indice = 0;

  return (
    <section id="requiere-atencion" className="grid scroll-mt-20 content-start gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b">
        <h2 className="pb-2 font-heading text-lg font-bold">Requiere tu atención</h2>
        <div role="tablist" aria-label="Filtrar lo que requiere atención" className="-mb-px flex gap-5 overflow-x-auto">
          {PESTANAS.map(([valor, texto]) => (
            <button
              key={valor}
              type="button"
              role="tab"
              aria-selected={pestana === valor}
              onClick={() => onPestana(valor)}
              className={cn(
                'border-b-2 pb-2 text-sm whitespace-nowrap transition-colors',
                pestana === valor
                  ? 'border-foreground font-semibold text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {texto} <span className="tabular-nums opacity-60">{cuenta(valor)}</span>
            </button>
          ))}
        </div>
      </div>

      {visibles.every((g) => g.items.length === 0) ? (
        <p className="py-6 text-sm text-muted-foreground">Nada pendiente aquí. Estás al día.</p>
      ) : (
        <div key={pestana} className="grid gap-6">
          {visibles.map((g) => (
            <div key={g.tipo}>
              {pestana === 'todo' && (
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <h3
                    className={cn(
                      'text-sm font-semibold',
                      g.tipo === 'vencidos' ? 'text-destructive' : g.tipo === 'revisar' ? 'text-primary' : 'text-amber-700 dark:text-solar',
                    )}
                  >
                    {g.titulo} <span className="font-normal text-muted-foreground tabular-nums">· {g.items.length}</span>
                  </h3>
                  {g.items.length > limite && (
                    <button
                      type="button"
                      onClick={() => onPestana(g.tipo)}
                      className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                      ver {g.items.length - limite} más
                    </button>
                  )}
                </div>
              )}
              <ul className="divide-y divide-border/70">
                {g.items.slice(0, limite).map((item) => (
                  <FilaAtencion key={item.id} item={item} indice={indice++} />
                ))}
              </ul>
            </div>
          ))}
          {pestana !== 'todo' && (
            <div>
              <EnlaceFlecha onClick={() => onVerTodo(pestana)}>
                {pestana === 'revisar' ? 'Abrir en Visitas' : 'Ver la lista completa'}
              </EnlaceFlecha>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// ---------- Visitas por estado ----------

function Estados({ resumen }: { resumen: Resumen }) {
  const navigate = useNavigate();
  const [encima, setEncima] = useState<EstadoVisita | null>(null);
  const [dibujado, setDibujado] = useState(false);
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => setDibujado(true));
    return () => cancelAnimationFrame(cuadro);
  }, []);

  const estados = ESTADOS.filter((e) => (resumen.visitasPorEstado[e] ?? 0) > 0);
  const total = estados.reduce((s, e) => s + (resumen.visitasPorEstado[e] ?? 0), 0);
  const R = 50;
  const C = 2 * Math.PI * R;
  const HUECO = 2.5; // separación entre tramos
  const tramos = estados.map((e, i) => {
    const largo = (C * (resumen.visitasPorEstado[e] ?? 0)) / total;
    const desde = estados.slice(0, i).reduce((s, x) => s + (C * (resumen.visitasPorEstado[x] ?? 0)) / total, 0);
    return { e, largo: Math.max(largo - HUECO, 0.5), desde };
  });

  return (
    <section className="grid content-start gap-4">
      <Encabezado titulo="Visitas por estado" extra={<EnlaceFlecha to="/visitas">Todas</EnlaceFlecha>} />
      <div className="grid grid-cols-[7.5rem_1fr] items-center gap-5">
        <svg viewBox="0 0 120 120" className="size-30" role="img" aria-label={`${total} visitas por estado`}>
          {tramos.map(({ e, largo, desde }, i) => (
            <circle
              key={e}
              cx="60"
              cy="60"
              r={R}
              fill="none"
              strokeLinecap="butt"
              transform="rotate(-90 60 60)"
              strokeDasharray={`${dibujado ? largo : 0} ${C}`}
              strokeDashoffset={-desde}
              strokeWidth={encima === e ? 11 : 7}
              className={cn(
                COLOR[e].trazo,
                'cursor-pointer motion-safe:transition-[stroke-dasharray,stroke-width] motion-safe:duration-700',
                encima && encima !== e && 'opacity-30',
              )}
              style={{ transitionDelay: dibujado ? '0ms' : `${i * 110}ms` }}
              onMouseEnter={() => setEncima(e)}
              onMouseLeave={() => setEncima(null)}
              onClick={() => navigate(`/visitas?estado=${e}`)}
            >
              <title>
                {NOMBRE_ESTADO_VISITA[e]}: {resumen.visitasPorEstado[e]}
              </title>
            </circle>
          ))}
          <text x="60" y="66" textAnchor="middle" className="fill-foreground font-heading text-[30px] font-extrabold tabular-nums">
            {encima ? resumen.visitasPorEstado[encima] : total}
          </text>
        </svg>
        <ul className="grid">
          {ESTADOS.map((e) => (
            <li key={e}>
              <Link
                to={`/visitas?estado=${e}`}
                onMouseEnter={() => setEncima(e)}
                onMouseLeave={() => setEncima(null)}
                onFocus={() => setEncima(e)}
                onBlur={() => setEncima(null)}
                className={cn(
                  'flex items-baseline gap-2 py-1 text-sm transition-opacity',
                  encima && encima !== e && 'opacity-40',
                )}
              >
                <span className={cn('relative -top-px size-2 shrink-0 rounded-full', COLOR[e].fondo)} />
                <span className="truncate">{NOMBRE_ESTADO_VISITA[e]}</span>
                <span aria-hidden="true" className="mx-1 flex-1 translate-y-[-3px] border-b border-dotted border-border" />
                <span className="font-semibold tabular-nums">{resumen.visitasPorEstado[e] ?? 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ---------- Esta semana ----------

function Semana({ resumen }: { resumen: Resumen }) {
  const hoy = hoyLocal();
  const dias = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${resumen.semana.lunes}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    return {
      iso,
      nombre: d.toLocaleDateString('es-CO', { weekday: 'narrow', timeZone: 'UTC' }),
      numero: d.getUTCDate(),
      visitas: resumen.semana.visitas.filter((v) => v.fechaProgramada.slice(0, 10) === iso),
    };
  });

  return (
    <section className="grid content-start gap-4">
      <Encabezado
        titulo="Esta semana"
        extra={<span className="text-xs text-muted-foreground">{plural(resumen.semana.visitas.length, 'visita', 'visitas')}</span>}
      />
      <div className="grid grid-cols-7">
        {dias.map((d) => {
          const esHoy = d.iso === hoy;
          return (
            <Link
              key={d.iso}
              to={`/visitas?desde=${d.iso}&hasta=${d.iso}`}
              title={d.visitas.map((v) => `${v.codigo} · ${NOMBRE_ESTADO_VISITA[v.estado]}`).join('\n') || 'Sin visitas'}
              className={cn('group grid justify-items-center gap-1.5 py-1', d.iso < hoy && 'opacity-55')}
            >
              <span className="text-[11px] font-medium text-muted-foreground uppercase">{d.nombre}</span>
              <span
                className={cn(
                  'flex size-9 items-center justify-center rounded-full font-heading text-base font-bold tabular-nums transition-colors group-hover:bg-muted',
                  esHoy && 'bg-sidebar text-white group-hover:bg-sidebar',
                )}
              >
                {d.numero}
              </span>
              <span className="flex h-1.5 gap-0.5">
                {d.visitas.slice(0, 4).map((v) => (
                  <span key={v.id} className={cn('size-1.5 rounded-full', COLOR[v.estado].fondo)} />
                ))}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

// ---------- Página ----------

// Panel de inicio del coordinador (HU-18).
export function PanelCoordinadorPage() {
  const { usuario } = useAuth();
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pestana, setPestana] = useState<Pestana>('todo');
  const [detalle, setDetalle] = useState<TipoDetalle | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api<Resumen>('/resumen')
      .then(setResumen)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar el resumen'));
  }, []);

  const primerNombre = usuario?.nombre.split(' ')[0] ?? '';

  if (error) return <MensajeError>{error}</MensajeError>;
  if (!resumen) return <PanelCargando />;

  const porRevisar = resumen.visitasPorEstado.REGISTRADA ?? 0;
  const enCampo = resumen.hoy.filter((v) => v.estado === 'EN_CURSO' || v.estado === 'PENDIENTE_SINCRONIZACION').length;
  const atrasos = resumen.compromisosVencidos + resumen.atrasadas.length;
  const fechaHoy = new Date(`${hoyLocal()}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

  // Frase que resume el día.
  const partes = [
    resumen.hoy.length > 0 &&
      `hoy hay ${plural(resumen.hoy.length, 'visita', 'visitas')} en la agenda${enCampo ? `, ${enCampo} en campo ahora` : ''}`,
    porRevisar > 0 && `${plural(porRevisar, 'registro espera', 'registros esperan')} tu revisión`,
    atrasos > 0 && `${plural(atrasos, 'asunto está atrasado', 'asuntos están atrasados')}`,
  ].filter(Boolean) as string[];
  const frase = partes.length
    ? `${partes.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`
    : 'Nada urgente por ahora: las visitas y los compromisos están al día.';

  function irA(p: Pestana) {
    setPestana(p);
    document.getElementById('requiere-atencion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function verTodo(p: Pestana) {
    if (p === 'revisar') navigate('/visitas?estado=REGISTRADA');
    else if (p === 'vencidos') setDetalle('compromisos-vencidos');
    else setDetalle('observaciones');
  }

  // Cifras del encabezado: número grande y lo que significa.
  const CIFRAS: { n: number; texto: string; tono?: string; accion: () => void }[] = [
    { n: porRevisar, texto: 'por revisar', accion: () => irA('revisar') },
    { n: atrasos, texto: 'atrasados', tono: atrasos ? 'text-destructive' : undefined, accion: () => irA('vencidos') },
    { n: resumen.observacionesAbiertas, texto: 'observaciones abiertas', accion: () => irA('observaciones') },
    { n: resumen.compromisosPendientes, texto: 'compromisos en plazo', accion: () => setDetalle('compromisos-pendientes') },
  ];

  return (
    <>
      <DetallePanel tipo={detalle} onCerrar={() => setDetalle(null)} />

      {/* Encabezado: fecha, saludo, resumen en una frase y cifras */}
      <header className="grid gap-8 pt-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-14">
        <div className="grid content-start gap-6">
          <div>
            <p className="text-sm text-muted-foreground first-letter:uppercase">{fechaHoy}</p>
            <h1 className="mt-1 font-heading text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
              {saludo()}, {primerNombre}.
            </h1>
            <p className="mt-3 max-w-[52ch] text-lg leading-relaxed text-muted-foreground first-letter:uppercase">{frase}</p>
          </div>

          <Cifras
            items={CIFRAS.map((c) => ({ n: c.n, texto: c.texto, rojo: Boolean(c.tono), onClick: c.accion }))}
          />

          <div>
            <Button size="lg" asChild>
              <Link to="/visitas">
                <Plus /> Programar visita
              </Link>
            </Button>
          </div>
        </div>

        <AgendaHoy resumen={resumen} />
      </header>

      <div className="mt-4 grid gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-14">
        <Atencion resumen={resumen} pestana={pestana} onPestana={setPestana} onVerTodo={verTodo} />
        <div className="grid content-start gap-10">
          <Estados resumen={resumen} />
          <Semana resumen={resumen} />
        </div>
      </div>
    </>
  );
}
