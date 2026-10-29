import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ExternalLink, HardHat, MapPin } from 'lucide-react';
import { DetalleCargando } from '@/components/Cargando';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EstadoBadge } from '@/components/EstadoBadge';
import { MensajeError } from '@/components/MensajeError';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { TONO_ESTADO_PROYECTO, TONO_ESTADO_VISITA } from '@/lib/estados';
import { formatoFecha } from '@/lib/fechas';
import {
  NOMBRE_ESTADO_PROYECTO,
  NOMBRE_ESTADO_VISITA,
  NOMBRE_TIPO_VISITA,
  type ProyectoDetalle,
} from '@/types';

// Historial de visitas de un proyecto, de la más reciente a la más antigua (HU-17, CA1).
export function ProyectoDetallePage() {
  const { id } = useParams();
  const { usuario } = useAuth();
  // Solo el coordinador tiene acceso al detalle de las visitas.
  const verVisitas = usuario?.rol === 'COORDINADOR';

  const [proyecto, setProyecto] = useState<ProyectoDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<ProyectoDetalle>(`/proyectos/${id}`)
      .then(setProyecto)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar el proyecto'));
  }, [id]);

  const volver = (
    <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
      <Link to="/proyectos">
        <ArrowLeft /> Proyectos
      </Link>
    </Button>
  );

  if (error) {
    return (
      <>
        {volver}
        <MensajeError>{error}</MensajeError>
      </>
    );
  }
  if (!proyecto) {
    return <DetalleCargando texto="Cargando proyecto…" />;
  }

  const tieneCoordenadas = proyecto.latitud !== null && proyecto.longitud !== null;

  return (
    <>
      <div className="grid gap-2">
        {volver}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{proyecto.codigo}</h1>
            <p className="mt-1 text-muted-foreground">{proyecto.nombre}</p>
          </div>
          <EstadoBadge tono={TONO_ESTADO_PROYECTO[proyecto.estado]} className="px-3 py-1 text-sm">
            {NOMBRE_ESTADO_PROYECTO[proyecto.estado]}
          </EstadoBadge>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid gap-1 text-sm">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4 text-muted-foreground" />
              {proyecto.municipio}, {proyecto.departamento}
            </span>
            {proyecto.descripcion && <p className="text-muted-foreground">{proyecto.descripcion}</p>}
          </div>
          {tieneCoordenadas && (
            <Button variant="outline" asChild>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${proyecto.latitud},${proyecto.longitud}`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink /> Ver en Google Maps
              </a>
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold">Historial de visitas ({proyecto.visitas.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {proyecto.visitas.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Este proyecto aún no tiene visitas.</p>
          ) : (
            // Línea de tiempo: un punto por visita, la más reciente arriba
            <ol className="grid gap-4 border-l-2 border-border pl-6">
              {proyecto.visitas.map((v) => (
                <li key={v.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 -left-7.75 size-3 rounded-full border-2 border-card bg-primary"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-muted-foreground tabular-nums">{formatoFecha(v.fechaProgramada)}</p>
                    <EstadoBadge tono={TONO_ESTADO_VISITA[v.estado]}>{NOMBRE_ESTADO_VISITA[v.estado]}</EstadoBadge>
                  </div>
                  <p className="font-semibold">
                    {verVisitas ? (
                      <Link to={`/visitas/${v.id}`} className="text-primary underline-offset-4 hover:underline">
                        {v.codigo}
                      </Link>
                    ) : (
                      v.codigo
                    )}{' '}
                    · {NOMBRE_TIPO_VISITA[v.tipo]}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <HardHat className="size-3.5" /> {v.tecnico.nombre}
                    </span>
                    <span>
                      {v._count.observaciones} observación(es) · {v._count.compromisos} compromiso(s)
                    </span>
                  </p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </>
  );
}