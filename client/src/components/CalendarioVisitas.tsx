import { useState } from 'react';
import { Link } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { hoyLocal } from '@/lib/fechas';
import { festivosColombia } from '@/lib/festivos';
import { cn } from '@/lib/utils';
import { NOMBRE_ESTADO_VISITA, type EstadoVisita, type VisitaResumen } from '@/types';

// Color de cada visita en el calendario según su estado (los mismos tonos de las pastillas).
const COLOR: Record<EstadoVisita, string> = {
  PROGRAMADA: 'border-blue-500 bg-blue-50 text-blue-950 dark:bg-blue-950/60 dark:text-blue-100',
  EN_CURSO: 'border-amber-500 bg-amber-50 text-amber-950 dark:bg-amber-950/60 dark:text-amber-100',
  PENDIENTE_SINCRONIZACION: 'border-violet-500 bg-violet-50 text-violet-950 dark:bg-violet-950/60 dark:text-violet-100',
  REGISTRADA: 'border-teal-500 bg-teal-50 text-teal-950 dark:bg-teal-950/60 dark:text-teal-100',
  REVISADA: 'border-green-500 bg-green-50 text-green-950 dark:bg-green-950/60 dark:text-green-100',
};
const PUNTO: Record<EstadoVisita, string> = {
  PROGRAMADA: 'bg-blue-500',
  EN_CURSO: 'bg-amber-500',
  PENDIENTE_SINCRONIZACION: 'bg-violet-500',
  REGISTRADA: 'bg-teal-500',
  REVISADA: 'bg-green-500',
};

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MAX_POR_DIA = 3;

const dosDigitos = (n: number) => String(n).padStart(2, '0');

// Calendario mensual de las visitas (vista alternativa a la tabla). Usa las visitas ya filtradas.
export function CalendarioVisitas({ visitas }: { visitas: VisitaResumen[] }) {
  const hoy = hoyLocal();
  const [mes, setMes] = useState(() => ({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) }));
  // En el celular se toca un día y sus visitas aparecen debajo del calendario.
  const [elegido, setElegido] = useState(hoy);

  const cambiarMes = (delta: number) =>
    setMes(({ anio, mes: m }) => {
      const fecha = new Date(anio, m - 1 + delta, 1);
      return { anio: fecha.getFullYear(), mes: fecha.getMonth() + 1 };
    });

  const titulo = new Date(mes.anio, mes.mes - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  const diasDelMes = new Date(mes.anio, mes.mes, 0).getDate();
  const vacios = (new Date(mes.anio, mes.mes - 1, 1).getDay() + 6) % 7; // lunes = 0
  const festivos = festivosColombia(mes.anio);

  // Visitas del mes agrupadas por día (AAAA-MM-DD).
  const porDia = new Map<string, VisitaResumen[]>();
  for (const v of visitas) {
    const dia = v.fechaProgramada.slice(0, 10);
    porDia.set(dia, [...(porDia.get(dia) ?? []), v]);
  }
  const estados = [...new Set(visitas.map((v) => v.estado))];

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-center gap-3">
        <Button variant="outline" size="icon-sm" aria-label="Mes anterior" onClick={() => cambiarMes(-1)}>
          <ChevronLeft />
        </Button>
        <h2 className="min-w-36 text-center font-heading text-lg font-bold first-letter:uppercase sm:min-w-44">{titulo}</h2>
        <Button variant="outline" size="icon-sm" aria-label="Mes siguiente" onClick={() => cambiarMes(1)}>
          <ChevronRight />
        </Button>
        {`${mes.anio}-${dosDigitos(mes.mes)}` !== hoy.slice(0, 7) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setMes({ anio: Number(hoy.slice(0, 4)), mes: Number(hoy.slice(5, 7)) });
              setElegido(hoy);
            }}
          >
            Hoy
          </Button>
        )}
      </div>

      {/* En el celular: celdas compactas con puntos. Desde tabletas: celdas con el detalle de cada visita. */}
      <div>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {DIAS.map((d) => (
            <div key={d} className="pb-1 text-center text-[11px] font-medium text-muted-foreground sm:text-xs">
              <span className="sm:hidden">{d.charAt(0)}</span>
              <span className="hidden sm:inline">{d}</span>
            </div>
          ))}
          {Array.from({ length: vacios }, (_, i) => (
            <div key={`v${i}`} className="rounded-lg sm:bg-muted/40" />
          ))}
          {Array.from({ length: diasDelMes }, (_, i) => {
            const dia = i + 1;
            const fecha = `${mes.anio}-${dosDigitos(mes.mes)}-${dosDigitos(dia)}`;
            const lista = porDia.get(fecha) ?? [];
            const esHoy = fecha === hoy;
            const finDeSemana = (vacios + i) % 7 >= 5;
            return (
              <div key={fecha}>
                {/* Celular */}
                <button
                  type="button"
                  onClick={() => setElegido(fecha)}
                  aria-pressed={elegido === fecha}
                  aria-label={`${dia}: ${lista.length} visita(s)`}
                  className={cn(
                    'flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg text-sm tabular-nums transition-colors sm:hidden',
                    finDeSemana && 'text-muted-foreground',
                    festivos.has(fecha) && 'text-destructive',
                    esHoy && 'font-bold text-primary',
                    elegido === fecha ? 'bg-sidebar text-white' : 'hover:bg-muted',
                  )}
                >
                  {dia}
                  <span className="flex h-1.5 gap-0.5">
                    {lista.slice(0, 3).map((v) => (
                      <span key={v.id} className={cn('size-1.5 rounded-full', PUNTO[v.estado])} />
                    ))}
                  </span>
                </button>

                {/* Tableta y computador */}
                <div
                  className={cn(
                    'hidden min-h-24 rounded-lg bg-card p-1.5 ring-1 ring-foreground/10 sm:block',
                    finDeSemana && 'bg-muted/50',
                    esHoy && 'ring-2 ring-primary',
                  )}
                >
                <div className="flex items-baseline gap-1.5 px-0.5">
                  <span className={cn('text-xs font-semibold tabular-nums', esHoy && 'text-primary')}>{dia}</span>
                  {festivos.has(fecha) && <span className="truncate text-[10px] text-muted-foreground">Festivo</span>}
                </div>
                <div className="mt-1 grid gap-1">
                  {lista.slice(0, MAX_POR_DIA).map((v) => (
                    <Link
                      key={v.id}
                      to={`/visitas/${v.id}`}
                      title={`${v.codigo} · ${v.proyecto.codigo} ${v.proyecto.municipio} · ${v.tecnico.nombre} · ${NOMBRE_ESTADO_VISITA[v.estado]}`}
                      className={cn(
                        'block truncate rounded border-l-[3px] px-1.5 py-0.5 text-[11px] leading-tight transition hover:brightness-95',
                        COLOR[v.estado],
                      )}
                    >
                      <span className="font-semibold">{v.codigo.replace(/^VIS-\d{4}-/, 'VIS-')}</span> · {v.proyecto.municipio}
                    </Link>
                  ))}
                  {lista.length > MAX_POR_DIA && (
                    <span className="px-1 text-[11px] text-muted-foreground">+{lista.length - MAX_POR_DIA} más</span>
                  )}
                </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Celular: visitas del día elegido */}
      <div className="grid gap-2 border-t pt-3 sm:hidden">
        <p className="text-sm font-semibold first-letter:uppercase">
          {new Date(`${elegido}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}
          {festivos.has(elegido) && <span className="font-normal text-destructive"> · festivo</span>}
        </p>
        {(porDia.get(elegido) ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin visitas este día.</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {(porDia.get(elegido) ?? []).map((v) => (
              <li key={v.id}>
                <Link to={`/visitas/${v.id}`} className="flex items-center gap-3 py-2.5">
                  <span className={cn('size-2 shrink-0 rounded-full', PUNTO[v.estado])} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {v.proyecto.municipio} · {v.codigo}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {NOMBRE_ESTADO_VISITA[v.estado]} · {v.tecnico.nombre}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {estados.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {estados.map((e) => (
            <span key={e} className="inline-flex items-center gap-1.5">
              <span className={cn('size-2.5 rounded-full', PUNTO[e])} /> {NOMBRE_ESTADO_VISITA[e]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
