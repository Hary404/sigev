import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type Ilustracion = 'calendario' | 'carpeta' | 'nube' | 'busqueda' | 'lista';

// Dibujos sencillos con los colores del tema; el pin ámbar flota suavemente.
function Dibujo({ tipo }: { tipo: Ilustracion }) {
  const pin = (x: number, y: number) => (
    <g className="flotar" transform={`translate(${x} ${y})`}>
      <path d="M0 0c-6.6 0-12 5.2-12 11.6C-12 20 0 31 0 31s12-11 12-19.4C12 5.2 6.6 0 0 0z" className="fill-solar" />
      <circle cx="0" cy="11.5" r="4.2" className="fill-card" />
    </g>
  );

  return (
    <svg viewBox="0 0 160 110" className="h-auto w-36 max-w-full" aria-hidden="true">
      <ellipse cx="80" cy="99" rx="54" ry="7" className="fill-muted" />
      {tipo === 'calendario' && (
        <>
          <rect x="36" y="30" width="86" height="62" rx="9" className="fill-card stroke-border" strokeWidth="2" />
          <path d="M36 39a9 9 0 0 1 9-9h68a9 9 0 0 1 9 9v8H36z" className="fill-primary" />
          <g className="fill-muted">
            {[0, 1, 2, 3].map((c) => [0, 1].map((f) => <rect key={`${c}${f}`} x={46 + c * 18} y={55 + f * 16} width="13" height="10" rx="2" />))}
          </g>
          {pin(122, 6)}
        </>
      )}
      {tipo === 'carpeta' && (
        <>
          <path d="M34 36a7 7 0 0 1 7-7h22l8 9h48a7 7 0 0 1 7 7v42a7 7 0 0 1-7 7H41a7 7 0 0 1-7-7z" className="fill-accent stroke-border" strokeWidth="2" />
          <rect x="34" y="46" width="92" height="46" rx="7" className="fill-card stroke-border" strokeWidth="2" />
          <rect x="48" y="60" width="44" height="6" rx="3" className="fill-muted" />
          <rect x="48" y="72" width="30" height="6" rx="3" className="fill-muted" />
          {pin(120, 12)}
        </>
      )}
      {tipo === 'nube' && (
        <>
          <path d="M50 84a20 20 0 0 1-2-40 26 26 0 0 1 50-6 21 21 0 0 1 14 46z" className="fill-card stroke-border" strokeWidth="2" />
          <circle cx="80" cy="64" r="15" className="fill-success/15" />
          <path d="M72 64l6 6 11-12" className="fill-none stroke-success" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          {pin(124, 10)}
        </>
      )}
      {tipo === 'busqueda' && (
        <>
          <rect x="30" y="30" width="78" height="60" rx="8" className="fill-card stroke-border" strokeWidth="2" />
          <rect x="42" y="44" width="40" height="6" rx="3" className="fill-muted" />
          <rect x="42" y="56" width="52" height="6" rx="3" className="fill-muted" />
          <rect x="42" y="68" width="30" height="6" rx="3" className="fill-muted" />
          <circle cx="110" cy="62" r="17" className="fill-card stroke-primary" strokeWidth="4" />
          <path d="M122 75l14 14" className="stroke-primary" strokeWidth="6" strokeLinecap="round" />
        </>
      )}
      {tipo === 'lista' && (
        <>
          <rect x="46" y="22" width="68" height="72" rx="8" className="fill-card stroke-border" strokeWidth="2" />
          <rect x="64" y="16" width="32" height="12" rx="4" className="fill-primary" />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <circle cx="60" cy={45 + i * 15} r="4.5" className="fill-success/20" />
              <rect x="70" y={42 + i * 15} width={34 - i * 6} height="6" rx="3" className="fill-muted" />
            </g>
          ))}
          {pin(120, 8)}
        </>
      )}
    </svg>
  );
}

// Estado vacío: un dibujo, una frase clara y, si aplica, la siguiente acción.
export function EstadoVacio({
  ilustracion,
  titulo,
  descripcion,
  accion,
  borde = true,
  className,
}: {
  ilustracion: Ilustracion;
  titulo: string;
  descripcion?: ReactNode;
  accion?: ReactNode;
  borde?: boolean; // con línea punteada alrededor (fuera de una tarjeta)
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-2 px-4 py-8 text-center',
        borde && 'rounded-xl border border-dashed',
        className,
      )}
    >
      <Dibujo tipo={ilustracion} />
      <p className="font-heading font-bold text-balance">{titulo}</p>
      {descripcion && <p className="max-w-sm text-sm text-pretty text-muted-foreground">{descripcion}</p>}
      {accion && <div className="mt-1">{accion}</div>}
    </div>
  );
}
