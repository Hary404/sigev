import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { Tono } from '@/lib/estados';

// Fondo y texto de la pastilla, y color del punto, para cada tono (claro y oscuro).
const ESTILO: Record<Tono, { caja: string; punto: string }> = {
  azul: { caja: 'bg-blue-50 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200', punto: 'bg-blue-500' },
  ambar: { caja: 'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200', punto: 'bg-amber-500' },
  violeta: { caja: 'bg-violet-50 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200', punto: 'bg-violet-500' },
  teal: { caja: 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-200', punto: 'bg-teal-500' },
  verde: { caja: 'bg-green-50 text-green-800 dark:bg-green-950/70 dark:text-green-200', punto: 'bg-green-500' },
  gris: { caja: 'bg-muted text-muted-foreground', punto: 'bg-muted-foreground/60' },
  rojo: { caja: 'bg-red-50 text-red-800 dark:bg-red-950/70 dark:text-red-200', punto: 'bg-red-500' },
};

interface Props {
  tono: Tono;
  children: ReactNode;
  className?: string;
}

// Pastilla de estado con un punto de color: <EstadoBadge tono="azul">Programada</EstadoBadge>
export function EstadoBadge({ tono, children, className }: Props) {
  const estilo = ESTILO[tono];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        estilo.caja,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', estilo.punto)} />
      {children}
    </span>
  );
}
