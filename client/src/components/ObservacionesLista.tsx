import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EstadoBadge } from '@/components/EstadoBadge';
import { MensajeError } from '@/components/MensajeError';
import { SelectNativo } from '@/components/SelectNativo';
import { api } from '@/lib/api';
import { TONO_IMPORTANCIA } from '@/lib/estados';
import {
  NOMBRE_CATEGORIA,
  NOMBRE_ESTADO_OBSERVACION,
  NOMBRE_IMPORTANCIA,
  type Compromiso,
  type EstadoObservacion,
  type Observacion,
} from '@/types';

const ESTADOS = Object.keys(NOMBRE_ESTADO_OBSERVACION) as EstadoObservacion[];

interface Props {
  visitaId: string;
  observaciones: Observacion[];
  compromisos: Compromiso[];
  puedeGestionar: boolean; // el coordinador cambia el estado (HU-16)
  onCambio: (observaciones: Observacion[]) => void;
}

// Observaciones de una visita ya registrada. El coordinador puede cambiar su estado.
export function ObservacionesLista({ visitaId, observaciones, compromisos, puedeGestionar, onCambio }: Props) {
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState<string | null>(null);

  async function cambiarEstado(o: Observacion, estado: EstadoObservacion) {
    setErrores((e) => ({ ...e, [o.id]: '' }));
    setGuardando(o.id);
    try {
      const actualizada = await api<Observacion>(`/visitas/${visitaId}/observaciones/${o.id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ estado }),
      });
      onCambio(observaciones.map((x) => (x.id === o.id ? actualizada : x)));
    } catch (err) {
      setErrores((e) => ({ ...e, [o.id]: err instanceof Error ? err.message : 'No se pudo cambiar el estado' }));
    } finally {
      setGuardando(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-bold">Observaciones ({observaciones.length})</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {observaciones.map((o) => {
          const asociados = compromisos.filter((c) => c.observacionId === o.id);
          const cumplidos = asociados.filter((c) => c.estado === 'CUMPLIDO').length;
          return (
            <div key={o.id} className="grid gap-2 rounded-lg border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-medium">{o.descripcion}</p>
                {puedeGestionar ? (
                  <SelectNativo
                    aria-label="Estado de la observación"
                    className="w-40"
                    value={o.estado}
                    disabled={guardando === o.id}
                    onChange={(e) => void cambiarEstado(o, e.target.value as EstadoObservacion)}
                  >
                    {ESTADOS.map((e) => (
                      <option key={e} value={e}>
                        {NOMBRE_ESTADO_OBSERVACION[e]}
                      </option>
                    ))}
                  </SelectNativo>
                ) : (
                  <span className="text-xs text-muted-foreground">{NOMBRE_ESTADO_OBSERVACION[o.estado]}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">{NOMBRE_CATEGORIA[o.categoria]}</Badge>
                <EstadoBadge tono={TONO_IMPORTANCIA[o.importancia]}>{NOMBRE_IMPORTANCIA[o.importancia]}</EstadoBadge>
              </div>
              {o.recomendacion && <p className="text-sm text-muted-foreground">Recomendación: {o.recomendacion}</p>}
              {asociados.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Compromisos asociados: {cumplidos} de {asociados.length} cumplidos
                </p>
              )}
              {errores[o.id] && <MensajeError>{errores[o.id]}</MensajeError>}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
