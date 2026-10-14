import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { apiBlob } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Evidencia } from '@/types';

interface Props {
  visitaId: string;
  evidencia: Evidencia;
  className?: string;
}

// Muestra una foto de evidencia. La descarga con el token (la ruta está protegida)
// y al tocarla se abre en tamaño completo en otra pestaña.
// Si la foto se tomó sin conexión y aún no se envía, se muestra la copia del dispositivo.
export function FotoEvidencia({ visitaId, evidencia, className }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let activo = true;
    let creada: string | null = null;
    const local = evidencia.archivoLocal;
    (local ? Promise.resolve(local) : apiBlob(`/visitas/${visitaId}/evidencias/${evidencia.id}/archivo`))
      .then((blob) => {
        if (!activo) return;
        creada = URL.createObjectURL(blob);
        setUrl(creada);
      })
      .catch(() => {
        if (activo) setFallo(true);
      });
    // Al salir de la pantalla se libera la memoria de la imagen.
    return () => {
      activo = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, [visitaId, evidencia.id, evidencia.archivoLocal]);

  const caja = cn('aspect-[4/3] w-full overflow-hidden rounded-lg bg-muted', className);

  if (fallo) {
    return (
      <div className={cn(caja, 'flex flex-col items-center justify-center gap-1 text-xs text-muted-foreground')}>
        <ImageOff className="size-5" /> No se pudo cargar
      </div>
    );
  }
  if (!url) {
    return <div className={cn(caja, 'animate-pulse')} />;
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className={cn(caja, 'block')}>
      <img src={url} alt={evidencia.descripcion ?? 'Evidencia fotográfica'} className="size-full object-cover" />
    </a>
  );
}
