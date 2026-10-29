import { useSyncExternalStore, type CSSProperties } from 'react';
import { cerrarCelebracion, obtenerCelebracion, suscribirCelebracion } from '@/lib/celebracion';

// Piezas de confeti con dirección y giro fijos (se calculan una vez, no en cada render).
const COLORES = ['var(--solar)', 'var(--primary)', 'var(--success)', 'oklch(0.85 0.12 80)'];
const CONFETI = Array.from({ length: 28 }, (_, i) => {
  const angulo = (i / 28) * Math.PI * 2 + (i % 3) * 0.35;
  const distancia = 90 + ((i * 37) % 80);
  return {
    color: COLORES[i % COLORES.length],
    dx: Math.round(Math.cos(angulo) * distancia),
    dy: Math.round(Math.sin(angulo) * distancia - 30),
    giro: (i * 67) % 540,
    retraso: (i % 5) * 20,
  };
});

// Se muestra un momento al finalizar una visita; va una sola vez en main.tsx.
export function Celebracion() {
  const celebracion = useSyncExternalStore(suscribirCelebracion, obtenerCelebracion);
  if (!celebracion) return null;

  return (
    <div
      key={celebracion.id}
      role="status"
      onClick={cerrarCelebracion}
      className="fixed inset-0 z-[70] grid cursor-pointer place-items-center bg-background/60 backdrop-blur-sm animate-in fade-in-0 duration-200"
    >
      <div className="relative grid place-items-center">
        {CONFETI.map((c, i) => (
          <span
            key={i}
            className="confeti absolute top-1/2 left-1/2 h-3 w-2 rounded-[2px]"
            style={
              {
                background: c.color,
                '--dx': `${c.dx}px`,
                '--dy': `${c.dy}px`,
                '--giro': `${c.giro}deg`,
                animationDelay: `${c.retraso}ms`,
              } as CSSProperties
            }
          />
        ))}
        <div className="grid justify-items-center gap-2 rounded-2xl bg-popover px-8 py-6 text-center text-popover-foreground shadow-2xl ring-1 ring-foreground/10 animate-in zoom-in-90 duration-300">
          <svg viewBox="0 0 64 64" className="celebracion-check size-16" fill="none" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="32" cy="32" r="29" className="stroke-success" />
            <path d="M20 33l8 8 16-17" className="stroke-success" />
          </svg>
          <p className="font-heading text-lg font-bold">{celebracion.titulo}</p>
          {celebracion.detalle && <p className="text-sm text-muted-foreground">{celebracion.detalle}</p>}
        </div>
      </div>
    </div>
  );
}
