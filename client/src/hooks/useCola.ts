import { useEffect, useState } from 'react';
import { EVENTO_COLA, resumenCola } from '@/lib/cola';

type ResumenCola = Awaited<ReturnType<typeof resumenCola>>;

// Estado de la cola de sincronización; se actualiza solo cada vez que la cola cambia.
export function useCola(): ResumenCola {
  const [resumen, setResumen] = useState<ResumenCola>({
    pendientes: 0,
    errores: 0,
    sincronizando: false,
    ultimaSincronizacion: null,
  });

  useEffect(() => {
    const actualizar = () => {
      resumenCola()
        .then(setResumen)
        .catch(() => {});
    };
    actualizar();
    window.addEventListener(EVENTO_COLA, actualizar);
    return () => window.removeEventListener(EVENTO_COLA, actualizar);
  }, []);

  return resumen;
}
