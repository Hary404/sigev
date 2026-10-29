import { useSyncExternalStore } from 'react';
import { CircleAlert, CircleCheck, CloudUpload, X } from 'lucide-react';
import { cerrarAviso, obtenerAvisos, suscribirAvisos, type TipoAviso } from '@/lib/avisos';
import { cn } from '@/lib/utils';

const ICONO: Record<TipoAviso, typeof CircleCheck> = { exito: CircleCheck, error: CircleAlert, info: CloudUpload };
const COLOR: Record<TipoAviso, string> = {
  exito: 'bg-success/12 text-success',
  error: 'bg-destructive/12 text-destructive',
  info: 'bg-accent text-accent-foreground',
};
const BARRA: Record<TipoAviso, string> = { exito: 'bg-success', error: 'bg-destructive', info: 'bg-primary' };

// Contenedor de los avisos flotantes; va una sola vez en main.tsx.
export function Avisos() {
  const avisos = useSyncExternalStore(suscribirAvisos, obtenerAvisos);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[60] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
    >
      {avisos.map((a) => {
        const Icono = ICONO[a.tipo];
        return (
          <div
            key={a.id}
            role={a.tipo === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto relative grid grid-cols-[1.75rem_1fr_auto] items-start gap-3 overflow-hidden rounded-xl bg-popover p-3 pl-3.5 text-popover-foreground shadow-lg ring-1 ring-foreground/10',
              a.saliendo ? 'aviso-salida' : 'aviso-entrada',
            )}
          >
            <span className={cn('flex size-7 items-center justify-center rounded-full', COLOR[a.tipo])}>
              <Icono className="size-4" />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-semibold">{a.titulo}</p>
              {a.detalle && <p className="text-[13px] text-muted-foreground">{a.detalle}</p>}
            </div>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => cerrarAviso(a.id)}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
            <span
              className={cn('aviso-vida absolute bottom-0 left-0 h-[3px]', BARRA[a.tipo])}
              style={{ animationDuration: `${a.duracion}ms` }}
            />
          </div>
        );
      })}
    </div>
  );
}
