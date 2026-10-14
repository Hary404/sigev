import { useEffect } from 'react';
import { Link } from 'react-router';
import { CloudAlert, CloudUpload, RefreshCw } from 'lucide-react';
import { useCola } from '@/hooks/useCola';
import { useEnLinea } from '@/hooks/useEnLinea';
import { sincronizar } from '@/lib/cola';

const PASTILLA =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';
const VIOLETA = 'bg-violet-50 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200';
const ROJO = 'bg-red-50 text-red-800 dark:bg-red-950/70 dark:text-red-200';

// Muestra cuántos registros faltan por enviar y sincroniza solo al abrir la app
// y cada vez que vuelve la conexión (HU-13). Al tocarlo lleva a la pantalla de sincronización (HU-14).
export function EstadoSincronizacion() {
  const enLinea = useEnLinea();
  const { pendientes, errores, sincronizando } = useCola();

  useEffect(() => {
    if (enLinea) void sincronizar();
  }, [enLinea]);

  if (sincronizando) {
    return (
      <Link to="/sincronizacion" role="status" className={`${PASTILLA} ${VIOLETA}`}>
        <RefreshCw className="size-3.5 animate-spin" /> Sincronizando…
      </Link>
    );
  }
  if (errores > 0) {
    return (
      <Link to="/sincronizacion" role="status" className={`${PASTILLA} ${ROJO}`}>
        <CloudAlert className="size-3.5" /> {errores} con error
      </Link>
    );
  }
  if (pendientes > 0) {
    return (
      <Link to="/sincronizacion" role="status" className={`${PASTILLA} ${VIOLETA}`}>
        <CloudUpload className="size-3.5" /> {pendientes} por sincronizar
      </Link>
    );
  }
  return null;
}
