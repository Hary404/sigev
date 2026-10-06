import { Link } from 'react-router';
import { ChevronRight, MapPin } from 'lucide-react';
import { EstadoBadge } from '@/components/EstadoBadge';
import { TONO_ESTADO_VISITA } from '@/lib/estados';
import { cuandoRelativo, diasDesdeHoy, partesFecha } from '@/lib/fechas';
import { NOMBRE_ESTADO_VISITA, NOMBRE_TIPO_VISITA, type VisitaResumen } from '@/types';

// Tarjeta de una visita en la lista del técnico (HU-07). Pensada primero para celular.
export function TarjetaVisita({ visita }: { visita: VisitaResumen }) {
  const { dia, mes, diaSemana } = partesFecha(visita.fechaProgramada);
  // Una visita programada cuya fecha ya pasó y que nunca se inició.
  const sinIniciar = visita.estado === 'PROGRAMADA' && diasDesdeHoy(visita.fechaProgramada) < 0;

  return (
    <Link
      to={`/visitas/${visita.id}`}
      className="group flex gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {/* Hoja de calendario con la fecha */}
      <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-accent py-2 text-accent-foreground">
        <span className="text-xs font-medium uppercase">{mes}</span>
        <span className="font-heading text-2xl leading-none font-bold">{dia}</span>
        <span className="text-[11px]">{diaSemana}</span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {visita.codigo} · {cuandoRelativo(visita.fechaProgramada)}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {sinIniciar && <EstadoBadge tono="rojo">Sin iniciar</EstadoBadge>}
            <EstadoBadge tono={TONO_ESTADO_VISITA[visita.estado]}>{NOMBRE_ESTADO_VISITA[visita.estado]}</EstadoBadge>
          </div>
        </div>
        <p className="mt-1.5 leading-snug font-semibold">
          {visita.proyecto.codigo} · {visita.proyecto.nombre}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="size-3.5 shrink-0" />
          {visita.proyecto.municipio}, {visita.proyecto.departamento}
        </p>
        <p className="mt-2 text-sm">{NOMBRE_TIPO_VISITA[visita.tipo]}</p>
      </div>

      <ChevronRight className="size-5 shrink-0 self-center text-muted-foreground transition group-hover:translate-x-0.5" />
    </Link>
  );
}
