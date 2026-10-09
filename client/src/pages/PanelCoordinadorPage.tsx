import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  AlertTriangle,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  Eye,
  ListChecks,
  Plus,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EstadoBadge } from '@/components/EstadoBadge';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { TONO_ESTADO_VISITA, estaVencido } from '@/lib/estados';
import { cuandoRelativo, formatoFecha } from '@/lib/fechas';
import { cn } from '@/lib/utils';
import { NOMBRE_ESTADO_VISITA, NOMBRE_TIPO_VISITA, type EstadoVisita, type Resumen, type VisitaPanel } from '@/types';

const ESTADOS = Object.keys(NOMBRE_ESTADO_VISITA) as EstadoVisita[];

// Color de la barra de cada estado.
const COLOR_BARRA: Record<EstadoVisita, string> = {
  PROGRAMADA: 'bg-blue-500',
  EN_CURSO: 'bg-amber-500',
  PENDIENTE_SINCRONIZACION: 'bg-violet-500',
  REGISTRADA: 'bg-teal-500',
  REVISADA: 'bg-green-500',
};

// Tarjeta de indicador. Si tiene "to", es un enlace al listado filtrado.
function Indicador({
  etiqueta,
  valor,
  icono: Icono,
  to,
  alerta = false,
}: {
  etiqueta: string;
  valor: number;
  icono: LucideIcon;
  to?: string;
  alerta?: boolean; // resalta en rojo cuando hay algo que requiere acción
}) {
  const activa = alerta && valor > 0;
  const contenido = (
    <div
      className={cn(
        'flex h-full items-center gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition',
        activa && 'ring-2 ring-destructive/50',
        to && 'hover:ring-primary/40',
      )}
    >
      <div
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-lg',
          activa ? 'bg-destructive/10 text-destructive' : 'bg-accent text-accent-foreground',
        )}
      >
        <Icono className="size-5" />
      </div>
      <div className="min-w-0">
        <p className={cn('font-heading text-3xl leading-none font-bold tabular-nums', activa && 'text-destructive')}>
          {valor}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{etiqueta}</p>
      </div>
    </div>
  );
  return to ? (
    <Link to={to} className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
      {contenido}
    </Link>
  ) : (
    contenido
  );
}

// Una fila de visita en las listas cortas del panel.
function FilaVisita({ v, extra }: { v: VisitaPanel; extra?: ReactNode }) {
  return (
    <Link
      to={`/visitas/${v.id}`}
      className="group flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {v.codigo} · {v.proyecto.codigo} {v.proyecto.municipio}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {formatoFecha(v.fechaProgramada)} · {NOMBRE_TIPO_VISITA[v.tipo]} · {v.tecnico.nombre}
        </p>
      </div>
      {extra}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
    </Link>
  );
}

// Panel de inicio del coordinador (HU-18).
export function PanelCoordinadorPage() {
  const { usuario } = useAuth();
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Resumen>('/resumen')
      .then(setResumen)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar el resumen'));
  }, []);

  const primerNombre = usuario?.nombre.split(' ')[0] ?? '';
  const encabezado = (
    <PageHeader
      titulo={`Hola, ${primerNombre}`}
      descripcion="Esto es lo que requiere tu atención en las visitas técnicas."
      acciones={
        <Button size="lg" asChild>
          <Link to="/visitas">
            <Plus /> Programar visita
          </Link>
        </Button>
      }
    />
  );

  if (error) {
    return (
      <>
        {encabezado}
        <MensajeError>{error}</MensajeError>
      </>
    );
  }
  if (!resumen) {
    return (
      <>
        {encabezado}
        <p className="py-10 text-center text-sm text-muted-foreground">Cargando resumen…</p>
      </>
    );
  }

  const totalVisitas = ESTADOS.reduce((suma, e) => suma + (resumen.visitasPorEstado[e] ?? 0), 0);

  return (
    <>
      {encabezado}

      {/* Indicadores principales */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador
          etiqueta="Visitas por revisar"
          valor={resumen.visitasPorEstado.REGISTRADA ?? 0}
          icono={Eye}
          to="/visitas?estado=REGISTRADA"
        />
        <Indicador etiqueta="Observaciones abiertas" valor={resumen.observacionesAbiertas} icono={ClipboardCheck} />
        <Indicador etiqueta="Compromisos pendientes" valor={resumen.compromisosPendientes} icono={ListChecks} />
        <Indicador
          etiqueta="Compromisos vencidos"
          valor={resumen.compromisosVencidos}
          icono={AlertTriangle}
          alerta
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          {/* Visitas por estado, con barras proporcionales */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold">Visitas por estado ({totalVisitas})</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1">
              {ESTADOS.map((e) => {
                const cantidad = resumen.visitasPorEstado[e] ?? 0;
                const porcentaje = totalVisitas ? (cantidad / totalVisitas) * 100 : 0;
                return (
                  <Link
                    key={e}
                    to={`/visitas?estado=${e}`}
                    className="grid grid-cols-[minmax(0,10rem)_1fr_2rem] items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted"
                  >
                    <EstadoBadge tono={TONO_ESTADO_VISITA[e]} className="w-fit">
                      {NOMBRE_ESTADO_VISITA[e]}
                    </EstadoBadge>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className={cn('h-full rounded-full', COLOR_BARRA[e])} style={{ width: `${porcentaje}%` }} />
                    </div>
                    <span className="text-right text-sm font-medium tabular-nums">{cantidad}</span>
                  </Link>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold">Esperan tu revisión</CardTitle>
            </CardHeader>
            <CardContent>
              {resumen.porRevisar.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">No hay visitas pendientes de revisión.</p>
              ) : (
                <div className="grid">
                  {resumen.porRevisar.map((v) => (
                    <FilaVisita key={v.id} v={v} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold">Próximas visitas</CardTitle>
            </CardHeader>
            <CardContent>
              {resumen.proximas.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">No hay visitas programadas desde hoy.</p>
              ) : (
                <div className="grid">
                  {resumen.proximas.map((v) => (
                    <FilaVisita
                      key={v.id}
                      v={v}
                      extra={<span className="shrink-0 text-xs text-muted-foreground">{cuandoRelativo(v.fechaProgramada)}</span>}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Columna derecha: compromisos más cercanos a su fecha límite */}
        <Card className="content-start">
          <CardHeader>
            <CardTitle className="text-base font-bold">Compromisos por vencer</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            {resumen.compromisosProximos.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">No hay compromisos sin cumplir.</p>
            )}
            {resumen.compromisosProximos.map((c) => {
              const vencido = estaVencido(c);
              return (
                <Link
                  key={c.id}
                  to={`/visitas/${c.visita.id}`}
                  className={cn(
                    'grid gap-1 rounded-lg border p-3 transition-colors hover:bg-muted',
                    vencido && 'border-destructive/40',
                  )}
                >
                  <p className="text-sm font-medium">{c.accion}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.responsable} · {c.visita.codigo} ({c.visita.proyecto.codigo})
                  </p>
                  <p className={cn('flex items-center gap-1.5 text-xs', vencido ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                    <CalendarClock className="size-3.5" />
                    {vencido ? 'Venció' : 'Vence'} el {formatoFecha(c.fechaLimite)}
                  </p>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </>
  );
}