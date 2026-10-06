import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface Props {
  etiqueta: string;
  opcional?: boolean;
  ayuda?: ReactNode;
  className?: string;
  children: ReactNode;
}

// Envuelve un control de formulario con su etiqueta y un texto de ayuda opcional.
// Como todo va dentro de <label>, al hacer clic en la etiqueta se enfoca el control.
export function Campo({ etiqueta, opcional, ayuda, className, children }: Props) {
  return (
    <label className={cn('grid content-start gap-1.5 text-sm', className)}>
      <span className="font-medium">
        {etiqueta}
        {opcional && <span className="font-normal text-muted-foreground"> (opcional)</span>}
      </span>
      {children}
      {ayuda && <span className="text-xs text-muted-foreground">{ayuda}</span>}
    </label>
  );
}
