import { useEffect } from 'react';
import { CloudAlert, CloudUpload, RefreshCw } from 'lucide-react';
import { useCola } from '@/hooks/useCola';
import { useEnLinea } from '@/hooks/useEnLinea';
import { sincronizar } from '@/lib/cola';

const PASTILLA = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium';

// Muestra cuántos registros faltan por enviar y sincroniza solo al abrir la app
// y cada vez que vuelve la conexión (HU-13).
export function EstadoSincronizacion() {
  const enLinea = useEnLinea();
  const { pendientes, errores, sincronizando } = useCola();

  useEffect(() => {
    if (enLinea) void sincronizar();
  }, [enLinea]);

  if (sincronizando) {
    return (
      <span role="status" className={`${PASTILLA} bg-violet-50 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200`}>
        <RefreshCw className="size-3.5 animate-spin" /> Sincronizando…
      </span>
    );
  }
  if (errores > 0) {
    return (
      <span role="status" className={`${PASTILLA} bg-red-50 text-red-800 dark:bg-red-950/70 dark:text-red-200`}>
        <CloudAlert className="size-3.5" /> {errores} con error
      </span>
    );
  }
  if (pendientes > 0) {
    return (
      <span role="status" className={`${PASTILLA} bg-violet-50 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200`}>
        <CloudUpload className="size-3.5" /> {pendientes} por sincronizar
      </span>
    );
  }
  return null;
}
