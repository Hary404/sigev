import { FotoEvidencia } from '@/components/FotoEvidencia';
import { fechaHoraCaptura } from '@/lib/fechas';
import type { Evidencia, Observacion } from '@/types';

interface Props {
  visitaId: string;
  evidencias: Evidencia[];
  observaciones: Observacion[];
}

// Galería de solo lectura (coordinador, o técnico con la visita ya registrada).
export function GaleriaEvidencias({ visitaId, evidencias, observaciones }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {evidencias.map((e) => {
        const observacion = observaciones.find((o) => o.id === e.observacionId);
        return (
          <figure key={e.id} className="grid content-start gap-1.5">
            <FotoEvidencia visitaId={visitaId} evidencia={e} />
            <figcaption className="text-xs">
              {e.descripcion && <span className="block font-medium text-foreground">{e.descripcion}</span>}
              {observacion && <span className="block text-muted-foreground">Sobre: {observacion.descripcion}</span>}
              <span className="block text-muted-foreground">{fechaHoraCaptura(e.fechaCaptura)}</span>
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
