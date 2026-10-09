import { WifiOff } from 'lucide-react';
import { useEnLinea } from '@/hooks/useEnLinea';

// Aviso visible cuando no hay conexión (RNF-03). Con conexión no muestra nada.
export function IndicadorConexion() {
  const enLinea = useEnLinea();
  if (enLinea) return null;
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/70 dark:text-amber-200"
    >
      <WifiOff className="size-3.5" /> Sin conexión
    </span>
  );
}