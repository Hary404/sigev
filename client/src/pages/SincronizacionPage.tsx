import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EstadoBadge } from '@/components/EstadoBadge';
import { EstadoVacio } from '@/components/EstadoVacio';
import { avisar } from '@/lib/avisos';
import { confirmar } from '@/lib/confirmar';
import { PageHeader } from '@/components/PageHeader';
import { useCola } from '@/hooks/useCola';
import { useEnLinea } from '@/hooks/useEnLinea';
import {
  EVENTO_COLA,
  descartar,
  limpiarSincronizadas,
  operacionesEnOrden,
  reintentar,
  sincronizar,
  type EstadoOperacion,
  type Operacion,
  type TipoOperacion,
} from '@/lib/cola';
import { fechaHoraCaptura } from '@/lib/fechas';
import type { Tono } from '@/lib/estados';

const NOMBRE_OPERACION: Record<TipoOperacion, string> = {
  INICIAR: 'Inicio de la visita',
  REGISTRO: 'Borrador del registro',
  FINALIZAR: 'Finalización de la visita',
  OBSERVACION: 'Nueva observación',
  COMPROMISO: 'Nuevo compromiso',
  EVIDENCIA: 'Nueva foto de evidencia',
};

const ESTADO: Record<EstadoOperacion, { texto: string; tono: Tono }> = {
  PENDIENTE: { texto: 'Pendiente', tono: 'violeta' },
  ERROR: { texto: 'Error', tono: 'rojo' },
  SINCRONIZADA: { texto: 'Sincronizada', tono: 'verde' },
};

// Lista de operaciones de la cola; se actualiza sola cada vez que la cola cambia.
function useOperaciones(): Operacion[] {
  const [operaciones, setOperaciones] = useState<Operacion[]>([]);
  useEffect(() => {
    const cargar = () => {
      operacionesEnOrden()
        .then((lista) => setOperaciones(lista.reverse())) // la más reciente primero
        .catch(() => {});
    };
    cargar();
    window.addEventListener(EVENTO_COLA, cargar);
    return () => window.removeEventListener(EVENTO_COLA, cargar);
  }, []);
  return operaciones;
}

// Pantalla de sincronización del técnico (HU-13, HU-14): qué falta por enviar, qué falló y por qué.
export function SincronizacionPage() {
  const enLinea = useEnLinea();
  const { pendientes, errores, sincronizando, ultimaSincronizacion } = useCola();
  const operaciones = useOperaciones();
  const haySincronizadas = operaciones.some((o) => o.estado === 'SINCRONIZADA');

  async function quitar(o: Operacion) {
    const ok = await confirmar({
      titulo: '¿Descartar este registro?',
      descripcion: `«${NOMBRE_OPERACION[o.tipo]}» de ${o.visitaCodigo} se borrará de este dispositivo y no se enviará al servidor.`,
      textoConfirmar: 'Descartar',
      peligro: true,
    });
    if (!ok) return;
    await descartar(o.id);
    avisar.info('Registro descartado', `${NOMBRE_OPERACION[o.tipo]} · ${o.visitaCodigo}`);
  }

  let resumen: string;
  if (sincronizando) resumen = 'Enviando los registros al servidor…';
  else if (!enLinea && pendientes > 0) resumen = 'Sin conexión. Los registros se enviarán solos cuando vuelva la señal.';
  else if (errores > 0) resumen = 'Algunos registros no se pudieron enviar. Revisa el motivo y reinténtalo.';
  else if (pendientes > 0) resumen = 'Hay registros esperando para enviarse.';
  else resumen = 'Todo lo que registraste ya está en el servidor.';

  return (
    <>
      <PageHeader
        titulo="Sincronización"
        descripcion={resumen}
        acciones={
          <>
            {haySincronizadas && (
              <Button variant="ghost" size="lg" onClick={() => void limpiarSincronizadas()}>
                Limpiar historial
              </Button>
            )}
            <Button size="lg" disabled={!enLinea || sincronizando || pendientes === 0} onClick={() => void sincronizar()}>
              <RefreshCw className={sincronizando ? 'animate-spin' : undefined} /> Sincronizar ahora
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-3 gap-3">
        {[
          { etiqueta: 'Pendientes', valor: pendientes },
          { etiqueta: 'Con error', valor: errores },
          { etiqueta: 'Sincronizadas', valor: operaciones.filter((o) => o.estado === 'SINCRONIZADA').length },
        ].map((i) => (
          <Card key={i.etiqueta} size="sm">
            <CardContent>
              <p className="font-heading text-2xl leading-none font-bold tabular-nums">{i.valor}</p>
              <p className="mt-1 text-xs text-muted-foreground">{i.etiqueta}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {ultimaSincronizacion && (
        <p className="text-sm text-muted-foreground">Última sincronización: {fechaHoraCaptura(ultimaSincronizacion)}</p>
      )}

      {operaciones.length === 0 ? (
        <EstadoVacio
          ilustracion="nube"
          titulo={enLinea ? 'Todo está sincronizado' : 'Nada pendiente por enviar'}
          descripcion="Lo que registres sin conexión aparecerá aquí hasta que se envíe."
        />
      ) : (
        <div className="grid gap-3">
          {operaciones.map((o) => (
            <Card key={o.id} size="sm">
              <CardContent className="grid gap-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{NOMBRE_OPERACION[o.tipo]}</p>
                    <p className="text-sm text-muted-foreground">
                      <Link to={`/visitas/${o.visitaId}`} className="font-medium text-primary hover:underline">
                        {o.visitaCodigo}
                      </Link>
                      {' · registrado el '}
                      {fechaHoraCaptura(o.creadaEn)}
                      {o.intentos > 0 && ` · ${o.intentos} intento(s)`}
                    </p>
                  </div>
                  <EstadoBadge tono={ESTADO[o.estado].tono}>{ESTADO[o.estado].texto}</EstadoBadge>
                </div>

                {o.estado === 'ERROR' && (
                  <>
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/60 dark:text-red-200">
                      {o.error}
                    </p>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button variant="ghost" onClick={() => void quitar(o)}>
                        <Trash2 /> Descartar
                      </Button>
                      <Button variant="outline" disabled={!enLinea || sincronizando} onClick={() => void reintentar(o.id)}>
                        <RotateCcw /> Reintentar
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
