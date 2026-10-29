import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const reducirMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Número que sube desde el valor anterior (o desde 0) hasta el nuevo.
export function NumeroAnimado({ valor, duracion = 800 }: { valor: number; duracion?: number }) {
  const [mostrado, setMostrado] = useState(0);
  const actual = useRef(0); // último valor dibujado, para continuar desde ahí

  useEffect(() => {
    const desde = actual.current;
    const inicio = performance.now();
    const sinAnimar = reducirMovimiento();
    let cuadro = 0;
    const paso = (ahora: number) => {
      const p = sinAnimar ? 1 : Math.min(1, (ahora - inicio) / duracion);
      const suave = 1 - (1 - p) ** 3;
      const n = Math.round(desde + (valor - desde) * suave);
      actual.current = n;
      setMostrado(n);
      if (p < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [valor, duracion]);

  return <span className="tabular-nums">{mostrado}</span>;
}

// Relleno de una barra de progreso que crece desde 0 al aparecer.
export function BarraAnimada({ porcentaje, className }: { porcentaje: number; className?: string }) {
  const [ancho, setAncho] = useState(0);

  useEffect(() => {
    const cuadro = requestAnimationFrame(() => setAncho(porcentaje));
    return () => cancelAnimationFrame(cuadro);
  }, [porcentaje]);

  return (
    <div
      className={cn('h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none', className)}
      style={{ width: `${ancho}%` }}
    />
  );
}
