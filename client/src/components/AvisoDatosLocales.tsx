import { HardDriveDownload } from 'lucide-react';
import { fechaHoraCaptura } from '@/lib/fechas';

// Aviso cuando lo que se ve viene de la copia guardada en el dispositivo y no del servidor.
export function AvisoDatosLocales({ guardadoEn }: { guardadoEn: string }) {
  return (
    <div role="status" className="flex items-start gap-3 rounded-lg border border-solar/50 bg-solar/10 p-3 text-sm">
      <HardDriveDownload className="mt-0.5 size-4 shrink-0" />
      <p>
        Sin conexión: estás viendo la información guardada en este dispositivo el{' '}
        <span className="font-medium">{fechaHoraCaptura(guardadoEn)}</span>.
      </p>
    </div>
  );
}