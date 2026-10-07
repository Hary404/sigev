import { useState } from 'react';
import { CalendarClock, MessageSquarePlus, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Campo } from '@/components/Campo';
import { EstadoBadge } from '@/components/EstadoBadge';
import { MensajeError } from '@/components/MensajeError';
import { SelectNativo } from '@/components/SelectNativo';
import { api } from '@/lib/api';
import { TONO_ESTADO_COMPROMISO, estaVencido } from '@/lib/estados';
import { fechaHoraCaptura, formatoFecha } from '@/lib/fechas';
import { NOMBRE_ESTADO_COMPROMISO, type Compromiso, type EstadoCompromiso, type Observacion } from '@/types';

const ESTADOS = Object.keys(NOMBRE_ESTADO_COMPROMISO) as EstadoCompromiso[];

// Formulario corto para registrar una nota de seguimiento y, si aplica, el nuevo estado.
function SeguimientoForm({
  visitaId,
  compromiso,
  onGuardado,
  onCancelar,
}: {
  visitaId: string;
  compromiso: Compromiso;
  onGuardado: (c: Compromiso) => void;
  onCancelar: () => void;
}) {
  const [estadoNuevo, setEstadoNuevo] = useState<EstadoCompromiso>(compromiso.estado);
  const [nota, setNota] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      const actualizado = await api<Compromiso>(`/visitas/${visitaId}/compromisos/${compromiso.id}/seguimientos`, {
        method: 'POST',
        body: JSON.stringify({ estadoNuevo, nota }),
      });
      onGuardado(actualizado);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el seguimiento');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void enviar();
      }}
      className="grid gap-3 rounded-lg border-2 border-primary/30 bg-accent/40 p-3"
    >
      <Campo etiqueta="Estado del compromiso">
        <SelectNativo value={estadoNuevo} onChange={(e) => setEstadoNuevo(e.target.value as EstadoCompromiso)}>
          {ESTADOS.map((e) => (
            <option key={e} value={e}>
              {NOMBRE_ESTADO_COMPROMISO[e]}
            </option>
          ))}
        </SelectNativo>
      </Campo>
      <Campo etiqueta="Nota de seguimiento">
        <Textarea
          required
          minLength={3}
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="El contratista confirmó el cambio del sello; queda pendiente la prueba de presión."
        />
      </Campo>
      {error && <MensajeError>{error}</MensajeError>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" size="lg" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Guardar seguimiento'}
        </Button>
      </div>
    </form>
  );
}

interface Props {
  visitaId: string;
  compromisos: Compromiso[];
  observaciones: Observacion[];
  puedeGestionar: boolean; // el coordinador registra seguimientos (HU-16)
  onCambio: (compromisos: Compromiso[]) => void;
}

// Compromisos de una visita ya registrada, con su historial de seguimiento.
export function CompromisosLista({ visitaId, compromisos, observaciones, puedeGestionar, onCambio }: Props) {
  const [abierto, setAbierto] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-bold">Compromisos ({compromisos.length})</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {compromisos.map((c) => {
          const observacion = observaciones.find((o) => o.id === c.observacionId);
          const seguimientos = c.seguimientos ?? [];
          return (
            <div key={c.id} className="grid gap-2 rounded-lg border p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-medium">{c.accion}</p>
                {estaVencido(c) ? (
                  <EstadoBadge tono="rojo">Vencido</EstadoBadge>
                ) : (
                  <EstadoBadge tono={TONO_ESTADO_COMPROMISO[c.estado]}>{NOMBRE_ESTADO_COMPROMISO[c.estado]}</EstadoBadge>
                )}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <UserRound className="size-3.5" /> {c.responsable}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="size-3.5" /> Vence el {formatoFecha(c.fechaLimite)}
                </span>
              </div>
              {observacion && <p className="text-xs text-muted-foreground">Surge de: {observacion.descripcion}</p>}

              {/* Historial de seguimiento: quién, cuándo, cambio de estado y nota */}
              {seguimientos.length > 0 && (
                <ol className="mt-1 grid gap-2 border-l-2 border-border pl-4">
                  {seguimientos.map((s) => (
                    <li key={s.id} className="text-sm">
                      <p className="text-xs text-muted-foreground">
                        {fechaHoraCaptura(s.fecha)} · {s.usuario.nombre}
                        {s.estadoAnterior !== s.estadoNuevo &&
                          ` · ${NOMBRE_ESTADO_COMPROMISO[s.estadoAnterior]} → ${NOMBRE_ESTADO_COMPROMISO[s.estadoNuevo]}`}
                      </p>
                      <p>{s.nota}</p>
                    </li>
                  ))}
                </ol>
              )}

              {puedeGestionar &&
                (abierto === c.id ? (
                  <SeguimientoForm
                    visitaId={visitaId}
                    compromiso={c}
                    onGuardado={(actualizado) => {
                      onCambio(compromisos.map((x) => (x.id === actualizado.id ? actualizado : x)));
                      setAbierto(null);
                    }}
                    onCancelar={() => setAbierto(null)}
                  />
                ) : (
                  <Button variant="outline" size="sm" className="w-fit" onClick={() => setAbierto(c.id)}>
                    <MessageSquarePlus /> Registrar seguimiento
                  </Button>
                ))}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
