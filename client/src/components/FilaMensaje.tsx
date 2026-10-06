import type { ReactNode } from 'react';
import { TableCell, TableRow } from '@/components/ui/table';

// Fila que ocupa toda la tabla para "Cargando…" o "No hay resultados".
export function FilaMensaje({ columnas, children }: { columnas: number; children: ReactNode }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={columnas} className="py-10 text-center whitespace-normal text-muted-foreground">
        {children}
      </TableCell>
    </TableRow>
  );
}
