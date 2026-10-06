import { Construction } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { EstadoBadge } from '@/components/EstadoBadge';
import { PageHeader } from '@/components/PageHeader';

// Pantalla temporal para las secciones que aún no se han construido.
export function PanelProvisional({ titulo, descripcion }: { titulo: string; descripcion: string }) {
  return (
    <>
      <PageHeader titulo={titulo} descripcion={descripcion} />
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-solar/15 text-warning">
            <Construction className="size-6" />
          </div>
          <EstadoBadge tono="ambar">En construcción</EstadoBadge>
          <p className="max-w-sm text-sm text-muted-foreground">
            Esta sección se construirá en las siguientes historias de usuario.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
