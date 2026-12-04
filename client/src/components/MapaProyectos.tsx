import { useId, useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EstadoBadge } from '@/components/EstadoBadge';
import { TONO_ESTADO_PROYECTO } from '@/lib/estados';
import { ALTO_MAPA, ANCHO_MAPA, COLOMBIA, proyectar } from '@/lib/mapaColombia';
import { cn } from '@/lib/utils';
import { NOMBRE_ESTADO_PROYECTO, type Proyecto } from '@/types';

// Margen alrededor del mapa para que los círculos de los bordes (y su pulso) no se corten.
const MARGEN = 34;

interface Region {
  nombre: string;
  proyectos: Proyecto[];
  x: number; // dónde se dibuja el círculo (separado de los vecinos si hace falta)
  y: number;
  x0: number; // dónde está de verdad (centro de sus proyectos)
  y0: number;
  radio: number;
  islas: boolean; // San Andrés y Providencia: va en el recuadro de la esquina
}

// Recuadro para San Andrés y Providencia, como en los mapas oficiales (las islas quedan lejos del continente).
const RECUADRO = { x: 6, y: 6, ancho: 92, alto: 82 };
const esIslas = (departamento: string) => /san andr[eé]s/i.test(departamento);
const radioDe = (n: number) => 11 + Math.min(n, 6) * 2;

// Agrupa los proyectos por departamento; el punto de cada región va en el centro de sus proyectos.
// Luego separa los círculos que quedarían montados unos sobre otros.
function agruparPorRegion(proyectos: Proyecto[]): Region[] {
  const grupos = new Map<string, Proyecto[]>();
  for (const p of proyectos) grupos.set(p.departamento, [...(grupos.get(p.departamento) ?? []), p]);
  const regiones = [...grupos].flatMap(([nombre, lista]): Region[] => {
    const radio = radioDe(lista.length);
    if (esIslas(nombre)) {
      const x = RECUADRO.x + RECUADRO.ancho / 2;
      const y = RECUADRO.y + RECUADRO.alto / 2 + 6;
      return [{ nombre, proyectos: lista, x, y, x0: x, y0: y, radio, islas: true }];
    }
    const ubicados = lista.filter((p) => p.latitud !== null && p.longitud !== null);
    if (ubicados.length === 0) return [];
    const puntos = ubicados.map((p) => proyectar(p.latitud!, p.longitud!));
    const x = puntos.reduce((s, p) => s + p.x, 0) / puntos.length;
    const y = puntos.reduce((s, p) => s + p.y, 0) / puntos.length;
    return [{ nombre, proyectos: lista, x, y, x0: x, y0: y, radio, islas: false }];
  });

  // Separación: si dos círculos se tocan, cada uno se aleja un poco del otro (varias pasadas).
  const continente = regiones.filter((r) => !r.islas);
  const ESPACIO = 6;
  for (let paso = 0; paso < 80; paso++) {
    let movio = false;
    for (let i = 0; i < continente.length; i++) {
      for (let j = i + 1; j < continente.length; j++) {
        const a = continente[i];
        const b = continente[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        const minimo = a.radio + b.radio + ESPACIO;
        if (d >= minimo) continue;
        if (d < 0.01) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        const empuje = (minimo - d) / 2;
        a.x -= (dx / d) * empuje;
        a.y -= (dy / d) * empuje;
        b.x += (dx / d) * empuje;
        b.y += (dy / d) * empuje;
        movio = true;
      }
    }
    // Que ninguno se salga del dibujo
    for (const r of continente) {
      r.x = Math.min(Math.max(r.x, r.radio - MARGEN + 4), ANCHO_MAPA + MARGEN - r.radio - 4);
      r.y = Math.min(Math.max(r.y, r.radio - MARGEN + 4), ALTO_MAPA + MARGEN - r.radio - 4);
    }
    if (!movio) break;
  }
  return regiones;
}

interface Props {
  proyectos: Proyecto[];
  region: string | null;
  onRegion: (departamento: string | null) => void;
  seleccionado: string | null;
  onSeleccionar: (id: string) => void;
}

// Mapa interactivo por regiones: un círculo por departamento con cuántos proyectos tiene.
export function MapaProyectos({ proyectos, region, onRegion, seleccionado, onSeleccionar }: Props) {
  const recorte = useId();
  const [encima, setEncima] = useState<string | null>(null);
  const regiones = agruparPorRegion(proyectos);
  const elegida = regiones.find((r) => r.nombre === region);
  const curvas = Array.from({ length: 34 }, (_, i) => i * 14);

  return (
    <div className="overflow-hidden rounded-xl bg-sidebar text-sidebar-foreground ring-1 ring-foreground/10 dark:bg-[oklch(0.25_0.035_208)]">
      <div className="px-5 pt-4">
        <h2 className="font-heading text-base font-bold text-white">Proyectos por región</h2>
        <p className="text-xs text-sidebar-foreground/70">Toca una región para ver sus proyectos.</p>
      </div>

      <svg
        viewBox={`${-MARGEN} ${-MARGEN} ${ANCHO_MAPA + 2 * MARGEN} ${ALTO_MAPA + 2 * MARGEN}`}
        className="mx-auto block w-full max-w-xs px-2"
        role="group"
        aria-label="Mapa de Colombia con los proyectos por región"
      >
        <defs>
          <clipPath id={recorte}>
            <path d={COLOMBIA} />
          </clipPath>
        </defs>
        <path
          d={COLOMBIA}
          className="cursor-pointer fill-white/5 stroke-white/30"
          strokeWidth={1.2}
          strokeLinejoin="round"
          onClick={() => onRegion(null)}
        />
        <g clipPath={`url(#${recorte})`} className="pointer-events-none">
          {curvas.map((y) => (
            <path
              key={y}
              d={`M-20 ${y} C 80 ${y - 26}, 160 ${y + 26}, 240 ${y} S 360 ${y - 26}, 420 ${y}`}
              className="fill-none stroke-white/[0.07]"
            />
          ))}
        </g>

        {/* Recuadro de San Andrés y Providencia */}
        {regiones.some((r) => r.islas) && (
          <g className="pointer-events-none">
            <rect
              x={RECUADRO.x}
              y={RECUADRO.y}
              width={RECUADRO.ancho}
              height={RECUADRO.alto}
              rx={8}
              className="fill-white/[0.04] stroke-white/25"
              strokeDasharray="4 3"
            />
            <text x={RECUADRO.x + 8} y={RECUADRO.y + 15} fontSize={10} fill="#fff" opacity={0.6}>
              San Andrés y Prov.
            </text>
          </g>
        )}

        {/* Líneas guía: del círculo (si se separó) a la ubicación real de la región */}
        {regiones
          .filter((r) => !r.islas && Math.hypot(r.x - r.x0, r.y - r.y0) > r.radio * 0.6)
          .map((r) => (
            <g key={`guia-${r.nombre}`} className="pointer-events-none" opacity={region !== null && region !== r.nombre ? 0.3 : 0.7}>
              <line x1={r.x0} y1={r.y0} x2={r.x} y2={r.y} stroke="#fff" strokeOpacity={0.45} strokeWidth={1} />
              <circle cx={r.x0} cy={r.y0} r={2.5} className="fill-solar" />
            </g>
          ))}

        {regiones.map((r) => {
          const activa = r.nombre === region;
          const atenuada = region !== null && !activa;
          const radio = r.radio; // más proyectos, círculo más grande
          const izquierda = r.x > ANCHO_MAPA - 110; // la etiqueta va al lado con más espacio
          return (
            <g
              key={r.nombre}
              role="button"
              tabIndex={0}
              aria-label={`${r.nombre}: ${r.proyectos.length} proyecto(s)`}
              aria-pressed={activa}
              className="cursor-pointer outline-none"
              opacity={atenuada ? 0.4 : 1}
              onClick={() => onRegion(activa ? null : r.nombre)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onRegion(activa ? null : r.nombre);
                }
              }}
              onMouseEnter={() => setEncima(r.nombre)}
              onMouseLeave={() => setEncima(null)}
            >
              {/* Pulso suave: indica que el punto se puede tocar */}
              {!activa && <circle cx={r.x} cy={r.y} r={radio} className="pulso pointer-events-none fill-solar" />}
              <circle cx={r.x} cy={r.y} r={radio + 5} className="fill-solar" opacity={activa ? 0.35 : 0.18} />
              <circle
                cx={r.x}
                cy={r.y}
                r={radio}
                className={activa ? 'fill-white' : 'fill-solar'}
                stroke="#fff"
                strokeWidth={activa ? 0 : 2}
              />
              <text
                x={r.x}
                y={r.y + 5}
                textAnchor="middle"
                fontSize={15}
                fontWeight={800}
                fill="#0e3a40"
                className="pointer-events-none"
              >
                {r.proyectos.length}
              </text>
              {(activa || encima === r.nombre) && (
                <text
                  x={izquierda ? r.x - radio - 8 : r.x + radio + 8}
                  y={r.y + 5}
                  textAnchor={izquierda ? 'end' : 'start'}
                  fontSize={15}
                  fontWeight={700}
                  fill="#fff"
                  className="pointer-events-none"
                  paintOrder="stroke"
                  stroke="#0e3a40"
                  strokeWidth={4}
                >
                  {r.islas ? 'San Andrés y Providencia' : r.nombre}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Proyectos de la región elegida */}
      {elegida ? (
        <div className="m-3 mt-1 rounded-lg bg-card p-3 text-card-foreground">
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="font-heading font-bold">
              {elegida.nombre}{' '}
              <span className="font-sans text-sm font-normal text-muted-foreground">
                · {elegida.proyectos.length} proyecto(s)
              </span>
            </p>
            <Button variant="ghost" size="icon-sm" aria-label="Ver todas las regiones" onClick={() => onRegion(null)}>
              <X />
            </Button>
          </div>
          <ul className="mt-1 grid">
            {elegida.proyectos.map((p) => (
              <li key={p.id} className={cn('flex items-center rounded-md transition-colors hover:bg-muted', p.id === seleccionado && 'bg-accent hover:bg-accent')}>
                <button
                  type="button"
                  onClick={() => onSeleccionar(p.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left text-sm"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {p.codigo} · {p.nombre}
                    </span>
                    <span className="block text-xs text-muted-foreground">{p.municipio}</span>
                  </span>
                  <EstadoBadge tono={TONO_ESTADO_PROYECTO[p.estado]}>{NOMBRE_ESTADO_PROYECTO[p.estado]}</EstadoBadge>
                </button>
                <Link
                  to={`/proyectos/${p.id}`}
                  aria-label={`Ver historial de ${p.codigo}`}
                  title="Ver historial"
                  className="mr-1 rounded p-1.5 text-muted-foreground hover:text-foreground"
                >
                  <ChevronRight className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
