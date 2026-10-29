import { Link } from 'react-router';
import { History } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EstadoPunto } from '@/components/Editorial';
import { TONO_ESTADO_GENERAL, TONO_IMPORTANCIA, estaVencido } from '@/lib/estados';
import { formatoFecha } from '@/lib/fechas';
import { cn } from '@/lib/utils';
import { NOMBRE_CATEGORIA, NOMBRE_ESTADO_GENERAL, NOMBRE_IMPORTANCIA, type Antecedentes } from '@/types';

// "Lo que quedó pendiente en este proyecto": compromisos sin cumplir y observaciones abiertas
// de visitas anteriores, para que el técnico sepa qué revisar en el sitio.
export function AntecedentesProyecto({ antecedentes, proyecto }: { antecedentes: Antecedentes; proyecto: string }) {
  const { ultimaVisita, observaciones, compromisos } = antecedentes;
  if (!ultimaVisita && observaciones.length === 0 && compromisos.length === 0) return null;
  const pendientes = observaciones.length + compromisos.length;

  return (
    <Card className="border-l-4 border-l-solar">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-bold">
          <History className="size-4 text-solar" /> Lo que quedó pendiente en este proyecto
        </CardTitle>
        <CardDescription>
          {pendientes > 0
            ? `${pendientes} ${pendientes === 1 ? 'asunto' : 'asuntos'} de visitas anteriores a ${proyecto}. Revisa en el sitio si ya se resolvieron.`
            : `Las visitas anteriores a ${proyecto} no dejaron asuntos abiertos.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        {/* Última visita */}
        {ultimaVisita && (
          <div className="grid gap-1.5 text-sm">
            <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Última visita</p>
            <p>
              <Link to={`/visitas/${ultimaVisita.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                {ultimaVisita.codigo}
              </Link>
              <span className="text-muted-foreground">
                {' '}
                · {formatoFecha(ultimaVisita.fechaProgramada)} · {ultimaVisita.tecnico}
              </span>
              {ultimaVisita.estadoGeneral && (
                <>
                  {' · '}
                  <EstadoPunto tono={TONO_ESTADO_GENERAL[ultimaVisita.estadoGeneral]}>
                    {NOMBRE_ESTADO_GENERAL[ultimaVisita.estadoGeneral]}
                  </EstadoPunto>
                </>
              )}
            </p>
            {ultimaVisita.conclusion && (
              <blockquote className="border-l-2 pl-3 leading-relaxed text-muted-foreground">{ultimaVisita.conclusion}</blockquote>
            )}
            {ultimaVisita.recomendaciones && (
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">Recomendó:</span> {ultimaVisita.recomendaciones}
              </p>
            )}
          </div>
        )}

        {compromisos.length > 0 && (
          <div className="grid gap-1">
            <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Compromisos sin cumplir · {compromisos.length}
            </p>
            <ul className="divide-y divide-border/70">
              {compromisos.map((c) => {
                const vencido = estaVencido(c);
                return (
                  <li key={c.id} className="grid gap-0.5 py-2.5">
                    <span className="font-medium">{c.accion}</span>
                    <span className="text-sm text-muted-foreground">
                      {c.responsable} ·{' '}
                      <span className={cn(vencido && 'font-medium text-destructive')}>
                        {vencido ? 'venció' : 'vence'} el {formatoFecha(c.fechaLimite)}
                      </span>{' '}
                      · de {c.visita.codigo}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {observaciones.length > 0 && (
          <div className="grid gap-1">
            <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Observaciones abiertas · {observaciones.length}
            </p>
            <ul className="divide-y divide-border/70">
              {observaciones.map((o) => (
                <li key={o.id} className="grid gap-0.5 py-2.5">
                  <span className="font-medium">{o.descripcion}</span>
                  <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                    <EstadoPunto tono={TONO_IMPORTANCIA[o.importancia]}>{NOMBRE_IMPORTANCIA[o.importancia]}</EstadoPunto>
                    <span>
                      {NOMBRE_CATEGORIA[o.categoria]} · de {o.visita.codigo}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
