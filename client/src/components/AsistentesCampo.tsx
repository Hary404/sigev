import { Plus, Trash2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Asistente } from '@/types';

interface Props {
  asistentes: Asistente[];
  onCambio: (asistentes: Asistente[]) => void;
  // El técnico que registra: se puede agregar con un toque.
  yo: Asistente;
}

// Tabla de asistentes del informe de comisión: nombre, cargo y entidad o dependencia.
export function AsistentesCampo({ asistentes, onCambio, yo }: Props) {
  const cambiar = (i: number, campo: keyof Asistente, valor: string) =>
    onCambio(asistentes.map((a, j) => (j === i ? { ...a, [campo]: valor } : a)));
  const yaEstoy = asistentes.some((a) => a.nombre.trim() === yo.nombre);

  return (
    <div className="grid gap-2">
      {asistentes.length === 0 && (
        <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
          Agrega a las personas que acompañaron la visita.
        </p>
      )}
      {asistentes.map((a, i) => (
        <div key={i} className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <Input aria-label="Nombre" placeholder="Nombre" value={a.nombre} onChange={(e) => cambiar(i, 'nombre', e.target.value)} />
          <Input aria-label="Cargo" placeholder="Cargo" value={a.cargo} onChange={(e) => cambiar(i, 'cargo', e.target.value)} />
          <Input
            aria-label="Entidad o dependencia"
            placeholder="Entidad o dependencia"
            value={a.entidad}
            onChange={(e) => cambiar(i, 'entidad', e.target.value)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Quitar asistente"
            onClick={() => onCambio(asistentes.filter((_, j) => j !== i))}
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => onCambio([...asistentes, { nombre: '', cargo: '', entidad: '' }])}
        >
          <Plus /> Agregar asistente
        </Button>
        {!yaEstoy && (
          <Button type="button" variant="ghost" onClick={() => onCambio([yo, ...asistentes])}>
            <UserPlus /> Agregarme
          </Button>
        )}
      </div>
    </div>
  );
}
