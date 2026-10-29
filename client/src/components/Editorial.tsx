import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { NumeroAnimado } from '@/components/Animados';
import type { Tono } from '@/lib/estados';
import { cn } from '@/lib/utils';

// Piezas del estilo "editorial" de SIGEV: jerarquía con tipografía y líneas finas, sin cajas.

// Fila de cifras grandes separadas por líneas verticales. Cada una puede funcionar como filtro.
export function Cifras({
  items,
}: {
  items: { n: number; texto: string; rojo?: boolean; activa?: boolean; onClick?: () => void }[];
}) {
  return (
    <div className="grid grid-cols-2 gap-y-5 border-t pt-5 sm:grid-cols-4 sm:divide-x sm:divide-border">
      {items.map((c) => {
        const contenido = (
          <>
            <span className={cn('block font-heading text-4xl leading-none font-extrabold tabular-nums', c.rojo && c.n > 0 && 'text-destructive')}>
              <NumeroAnimado valor={c.n} />
            </span>
            <span
              className={cn(
                'mt-1.5 block text-sm underline-offset-4',
                c.activa ? 'font-medium text-foreground underline decoration-solar decoration-2' : 'text-muted-foreground',
                c.onClick && 'group-hover:text-foreground group-hover:underline',
              )}
            >
              {c.texto}
            </span>
          </>
        );
        return (
          <div key={c.texto} className="sm:px-5 sm:first:pl-0">
            {c.onClick ? (
              <button type="button" onClick={c.onClick} aria-pressed={c.activa} className="group grid text-left">
                {contenido}
              </button>
            ) : (
              <div className="grid">{contenido}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Título de sección: texto pequeño en mayúsculas sobre una línea fina.
export function Encabezado({ titulo, extra }: { titulo: string; extra?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b pb-2">
      <h2 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{titulo}</h2>
      {extra}
    </div>
  );
}

// Enlace (o botón) de texto con flecha que avanza al pasar el mouse.
export function EnlaceFlecha({ to, children, onClick }: { to?: string; children: ReactNode; onClick?: () => void }) {
  const clase = 'group inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap text-primary underline-offset-4 hover:underline';
  const contenido = (
    <>
      {children}
      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
    </>
  );
  return to ? (
    <Link to={to} className={clase}>
      {contenido}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={clase}>
      {contenido}
    </button>
  );
}

// Color del punto para cada tono (estado con punto + texto, sin pastilla).
const PUNTO: Record<Tono, string> = {
  azul: 'bg-blue-500',
  ambar: 'bg-amber-500',
  violeta: 'bg-violet-500',
  teal: 'bg-teal-500',
  verde: 'bg-green-500',
  gris: 'bg-muted-foreground/50',
  rojo: 'bg-red-500',
};

export function EstadoPunto({ tono, children, className }: { tono: Tono; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 whitespace-nowrap', className)}>
      <span aria-hidden="true" className={cn('size-2 rounded-full', PUNTO[tono])} />
      {children}
    </span>
  );
}

// Encabezado de columna de tabla en el estilo editorial.
export const CABECERA = 'h-10 text-[11px] font-semibold tracking-[0.1em] text-muted-foreground uppercase';
