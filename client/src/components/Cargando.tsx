import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { TableCell, TableRow } from '@/components/ui/table';

// Esqueletos de carga: dibujan la forma de lo que viene en lugar de "Cargando…".
// Cada uno lleva un texto oculto para lectores de pantalla.

const Oculto = ({ texto }: { texto: string }) => <span className="sr-only">{texto}</span>;

// Filas de tabla mientras llegan los datos.
export function FilasCargando({ columnas, filas = 5, texto = 'Cargando…' }: { columnas: number; filas?: number; texto?: string }) {
  return (
    <>
      {Array.from({ length: filas }, (_, f) => (
        <TableRow key={f} className="hover:bg-transparent" aria-hidden={f > 0}>
          {Array.from({ length: columnas }, (_, c) => (
            <TableCell key={c} className="py-3.5">
              {f === 0 && c === 0 && <Oculto texto={texto} />}
              <Skeleton className="h-4" style={{ width: `${c === 0 ? 70 : 40 + ((f * 13 + c * 29) % 45)}%` }} />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}

// Lista de tarjetas (visitas del técnico, registros, etc.).
export function ListaCargando({ filas = 4, texto = 'Cargando…' }: { filas?: number; texto?: string }) {
  return (
    <div className="grid gap-3" role="status">
      <Oculto texto={texto} />
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10" aria-hidden="true">
          <Skeleton className="size-12 shrink-0 rounded-lg" />
          <div className="grid flex-1 gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

// Panel del coordinador: indicadores y tarjetas.
export function PanelCargando() {
  return (
    <div className="grid gap-6" role="status">
      <Oculto texto="Cargando resumen…" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <Skeleton className="size-10 rounded-lg" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-7 w-10" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3" aria-hidden="true">
        <div className="grid gap-6 lg:col-span-2">
          <BloqueCargando filas={5} />
          <BloqueCargando filas={3} />
        </div>
        <BloqueCargando filas={4} />
      </div>
    </div>
  );
}

// Tarjeta genérica con título y renglones.
function BloqueCargando({ filas }: { filas: number }) {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent className="grid gap-3">
        {Array.from({ length: filas }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-4 flex-1" style={{ maxWidth: `${55 + ((i * 17) % 40)}%` }} />
            <Skeleton className="ml-auto h-4 w-10" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// Página de detalle (visita, proyecto, informe).
export function DetalleCargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="grid gap-6" role="status">
      <Oculto texto={texto} />
      <div className="grid gap-3" aria-hidden="true">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-2/3 max-w-md" />
        <Skeleton className="h-4 w-1/2 max-w-sm" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3" aria-hidden="true">
        <div className="grid gap-6 lg:col-span-2">
          <BloqueCargando filas={4} />
          <BloqueCargando filas={3} />
        </div>
        <BloqueCargando filas={5} />
      </div>
    </div>
  );
}
