import type { ReactNode } from 'react';

interface Props {
  titulo: string;
  descripcion?: string;
  acciones?: ReactNode;
}

// Título de cada pantalla, con su descripción y los botones principales a la derecha.
export function PageHeader({ titulo, descripcion, acciones }: Props) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-balance">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-muted-foreground">{descripcion}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}
