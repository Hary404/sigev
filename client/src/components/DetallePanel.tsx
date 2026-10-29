import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Dialog } from 'radix-ui';
import { CalendarClock, ChevronRight, MapPin, X } from 'lucide-react';
import { EstadoBadge } from '@/components/EstadoBadge';
import { ListaCargando } from '@/components/Cargando';
import { EstadoVacio } from '@/components/EstadoVacio';
import { MensajeError } from '@/components/MensajeError';
import { api } from '@/lib/api';
import { TONO_ESTADO_COMPROMISO, TONO_IMPORTANCIA } from '@/lib/estados';
import { formatoFecha } from '@/lib/fechas';
import { cn } from '@/lib/utils';
import {
  NOMBRE_CATEGORIA,
  NOMBRE_ESTADO_COMPROMISO,
  NOMBRE_ESTADO_OBSERVACION,
  NOMBRE_IMPORTANCIA,
  type Compromiso,
  type Observacion,
} from '@/types';

export type TipoDetalle = 'observaciones' | 'compromisos-pendientes' | 'compromisos-vencidos';

interface VisitaCorta {
  id: string;
  codigo: string;
  fechaProgramada: string;
  proyecto: { codigo: string; municipio: string; departamento: string };
  tecnico: { nombre: string };
}
type ObservacionItem = Observacion & { visita: VisitaCorta };
type CompromisoItem = Compromiso & { visita: VisitaCorta };

const TEXTOS: Record<TipoDetalle, { titulo: string; descripcion: string; vacio: string }> = {
  observaciones: {
    titulo: 'Observaciones abiertas',
    descripcion: 'Situaciones encontradas en campo que aún no se cierran. Primero las de importancia alta.',
    vacio: 'No hay observaciones abiertas.',
  },
  'compromisos-pendientes': {
    titulo: 'Compromisos pendientes',
    descripcion: 'Acciones acordadas que todavía están dentro de su plazo, ordenadas por fecha límite.',
    vacio: 'No hay compromisos pendientes.',
  },
  'compromisos-vencidos': {
    titulo: 'Compromisos vencidos',
    descripcion: 'Acciones que pasaron su fecha límite sin cumplirse. Abre la visita para registrar el seguimiento.',
    vacio: 'No hay compromisos vencidos. ¡Todo al día!',
  },
};

// Visita a la que pertenece un elemento, con enlace a su detalle.
function PieVisita({ v }: { v: VisitaCorta }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
      <span className="font-medium text-primary">{v.codigo}</span>
      <span className="inline-flex items-center gap-1">
        <MapPin className="size-3" /> {v.proyecto.codigo} · {v.proyecto.municipio}, {v.proyecto.departamento}
      </span>
      <span>{v.tecnico.nombre}</span>
    </span>
  );
}

// Contenido de la ventana: se monta de nuevo cada vez que se abre (key), así carga datos frescos.
function Lista({ tipo, onCerrar }: { tipo: TipoDetalle; onCerrar: () => void }) {
  const [items, setItems] = useState<(ObservacionItem | CompromisoItem)[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<(ObservacionItem | CompromisoItem)[]>(`/resumen/detalle/${tipo}`)
      .then(setItems)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar la lista'));
  }, [tipo]);

  if (error) return <MensajeError>{error}</MensajeError>;
  if (!items) return <ListaCargando filas={4} texto="Cargando…" />;
  if (items.length === 0)
    return <EstadoVacio ilustracion="lista" borde={false} titulo={TEXTOS[tipo].vacio} className="py-6" />;

  return (
    <ul className="grid gap-2">
      {items.map((item, i) => (
        <li key={item.id} className="animar-entrada" style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
          <Link
            to={`/visitas/${item.visita.id}`}
            onClick={onCerrar}
            className="elevable group flex items-start gap-3 rounded-xl border bg-card p-3.5 hover:border-primary/40"
          >
            <div className="grid min-w-0 flex-1 gap-1.5">
              {tipo === 'observaciones' ? (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    <EstadoBadge tono={TONO_IMPORTANCIA[(item as ObservacionItem).importancia]}>
                      {NOMBRE_IMPORTANCIA[(item as ObservacionItem).importancia]}
                    </EstadoBadge>
                    <EstadoBadge tono="gris">{NOMBRE_CATEGORIA[(item as ObservacionItem).categoria]}</EstadoBadge>
                    <EstadoBadge tono="violeta">{NOMBRE_ESTADO_OBSERVACION[(item as ObservacionItem).estado]}</EstadoBadge>
                  </div>
                  <p className="text-sm font-medium">{(item as ObservacionItem).descripcion}</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium">{(item as CompromisoItem).accion}</p>
                  <span className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1',
                        tipo === 'compromisos-vencidos' ? 'font-medium text-destructive' : 'text-muted-foreground',
                      )}
                    >
                      <CalendarClock className="size-3.5" />
                      {tipo === 'compromisos-vencidos' ? 'Venció' : 'Vence'} el {formatoFecha((item as CompromisoItem).fechaLimite)}
                    </span>
                    <span className="text-muted-foreground">· Responsable: {(item as CompromisoItem).responsable}</span>
                    <EstadoBadge tono={TONO_ESTADO_COMPROMISO[(item as CompromisoItem).estado]}>
                      {NOMBRE_ESTADO_COMPROMISO[(item as CompromisoItem).estado]}
                    </EstadoBadge>
                  </span>
                </>
              )}
              <PieVisita v={item.visita} />
            </div>
            <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

// Ventana centrada con la lista completa detrás de una tarjeta del panel del coordinador.
export function DetallePanel({ tipo, onCerrar }: { tipo: TipoDetalle | null; onCerrar: () => void }) {
  const [ultimo, setUltimo] = useState<TipoDetalle>('observaciones');
  // Se recuerda el último tipo para que el título no desaparezca durante la animación de cierre.
  if (tipo && tipo !== ultimo) setUltimo(tipo);
  const textos = TEXTOS[tipo ?? ultimo];

  return (
    <Dialog.Root open={tipo !== null} onOpenChange={(o) => !o && onCerrar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[min(88dvh,48rem)] w-[min(42rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-popover text-popover-foreground shadow-2xl ring-1 ring-foreground/10 duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
          <div className="border-b px-6 py-5 pr-12">
            <Dialog.Title className="font-heading text-lg font-bold">{textos.titulo}</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">{textos.descripcion}</Dialog.Description>
          </div>
          <Dialog.Close
            aria-label="Cerrar"
            className="absolute top-4 right-4 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </Dialog.Close>
          <div className="overflow-y-auto px-6 py-5">{tipo && <Lista key={tipo} tipo={tipo} onCerrar={onCerrar} />}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
