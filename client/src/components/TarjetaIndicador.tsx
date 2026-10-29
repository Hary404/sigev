import type { LucideIcon } from 'lucide-react';
import { NumeroAnimado } from '@/components/Animados';
import { cn } from '@/lib/utils';

// Indicador numérico con ícono. Si recibe onClick funciona como filtro (se marca al estar activo).
export function TarjetaIndicador({
  etiqueta,
  valor,
  detalle,
  icono: Icono,
  alerta = false,
  activa = false,
  onClick,
}: {
  etiqueta: string;
  valor: number;
  detalle?: string;
  icono: LucideIcon;
  alerta?: boolean; // resalta en rojo cuando el valor es mayor que cero
  activa?: boolean;
  onClick?: () => void;
}) {
  const roja = alerta && valor > 0;
  const Contenedor = onClick ? 'button' : 'div';

  return (
    <Contenedor
      {...(onClick ? { type: 'button' as const, onClick, 'aria-pressed': activa } : {})}
      className={cn(
        'flex h-full items-center gap-4 rounded-xl bg-card p-4 text-left ring-1 ring-foreground/10',
        roja && 'ring-destructive/40',
        onClick && 'elevable cursor-pointer hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        activa && 'ring-2 ring-primary',
      )}
    >
      <span
        className={cn(
          'flex size-11 shrink-0 items-center justify-center rounded-xl',
          roja ? 'bg-destructive/10 text-destructive' : 'bg-accent text-accent-foreground',
        )}
      >
        <Icono className="size-5" />
      </span>
      <span className="min-w-0">
        <span className={cn('block font-heading text-3xl leading-none font-bold', roja && 'text-destructive')}>
          <NumeroAnimado valor={valor} />
        </span>
        <span className="mt-1 block text-sm font-medium">{etiqueta}</span>
        {detalle && <span className="block text-xs text-muted-foreground">{detalle}</span>}
      </span>
    </Contenedor>
  );
}
