import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Campo } from '@/components/Campo';
import { FotoEvidencia } from '@/components/FotoEvidencia';
import { MensajeError } from '@/components/MensajeError';
import { SelectNativo } from '@/components/SelectNativo';
import { EstadoBadge } from '@/components/EstadoBadge';
import { useEnLinea } from '@/hooks/useEnLinea';
import { avisar, avisarRegistro } from '@/lib/avisos';
import { confirmar } from '@/lib/confirmar';
import { api } from '@/lib/api';
import { fechaHoraCaptura } from '@/lib/fechas';
import { comprimirImagen, tamanoLegible } from '@/lib/imagenes';
import { registrar } from '@/lib/registroCampo';
import type { Evidencia, Observacion, VisitaDetalle } from '@/types';

const MAX_FOTOS = 20; // RN-09; el servidor aplica el mismo límite

// Foto ya comprimida que todavía no se ha subido.
interface Pendiente {
  blob: Blob;
  url: string; // vista previa local
  fechaCaptura: string;
  tamanoOriginal: number;
}

interface Props {
  visita: VisitaDetalle;
  evidencias: Evidencia[];
  observaciones: Observacion[];
  onCambio: (evidencias: Evidencia[]) => void;
}

// Fotos de evidencia mientras la visita está en curso (HU-09).
export function EvidenciasRegistro({ visita, evidencias, observaciones, onCambio }: Props) {
  const enLinea = useEnLinea();
  // Solo se puede relacionar con observaciones que ya están en el servidor.
  const enviadas = observaciones.filter((o) => !o.pendiente);
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);

  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const [descripcion, setDescripcion] = useState('');
  const [observacionId, setObservacionId] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Libera la vista previa anterior cuando cambia o al salir de la pantalla.
  useEffect(() => {
    return () => {
      if (pendiente) URL.revokeObjectURL(pendiente.url);
    };
  }, [pendiente]);

  async function elegida(archivo: File | undefined) {
    if (!archivo) return;
    setError(null);
    setProcesando(true);
    try {
      const blob = await comprimirImagen(archivo);
      setPendiente({
        blob,
        url: URL.createObjectURL(blob),
        // La fecha del archivo es la de la toma cuando la foto viene de la cámara.
        fechaCaptura: new Date(archivo.lastModified || Date.now()).toISOString(),
        tamanoOriginal: archivo.size,
      });
      setDescripcion('');
      setObservacionId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la foto');
    } finally {
      setProcesando(false);
    }
  }

  async function subir() {
    if (!pendiente) return;
    setError(null);
    setSubiendo(true);
    try {
      // Con o sin conexión; si no hay señal la foto queda guardada en la cola (HU-12)
      const nueva = await registrar(visita, {
        tipo: 'EVIDENCIA',
        datos: {
          archivo: pendiente.blob,
          descripcion: descripcion.trim() || null,
          observacionId: observacionId || null,
          fechaCaptura: pendiente.fechaCaptura,
        },
      });
      const agregada = nueva.evidencias.find((e) => !visita.evidencias.some((x) => x.id === e.id));
      if (agregada) onCambio([...evidencias, agregada]);
      setPendiente(null);
      avisarRegistro('Foto agregada', `Llevas ${evidencias.length + 1} de ${MAX_FOTOS} fotos.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir la foto');
    } finally {
      setSubiendo(false);
    }
  }

  async function eliminar(e: Evidencia) {
    const ok = await confirmar({
      titulo: '¿Quitar esta foto?',
      descripcion: 'La foto se eliminará de la evidencia de la visita.',
      textoConfirmar: 'Quitar foto',
      peligro: true,
    });
    if (!ok) return;
    setError(null);
    try {
      await api(`/visitas/${visita.id}/evidencias/${e.id}`, { method: 'DELETE' });
      onCambio(evidencias.filter((x) => x.id !== e.id));
      avisar.exito('Foto quitada');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar la foto');
    }
  }

  const lleno = evidencias.length >= MAX_FOTOS;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-bold">
          Evidencias fotográficas ({evidencias.length}/{MAX_FOTOS})
        </CardTitle>
        <CardDescription>
          Las fotos se reducen antes de subirlas para ahorrar datos.
          {!enLinea && ' Sin conexión se guardan en el dispositivo y se envían cuando vuelva la señal.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {evidencias.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {evidencias.map((e) => {
              const observacion = observaciones.find((o) => o.id === e.observacionId);
              return (
                <figure key={e.id} className="relative grid content-start gap-1.5">
                  <FotoEvidencia visitaId={visita.id} evidencia={e} />
                  {e.pendiente ? (
                    <EstadoBadge tono="violeta" className="absolute top-1.5 right-1.5 shadow-sm">
                      Por sincronizar
                    </EstadoBadge>
                  ) : (
                    enLinea && (
                      <Button
                        variant="secondary"
                        size="icon-sm"
                        aria-label="Quitar foto"
                        onClick={() => void eliminar(e)}
                        className="absolute top-1.5 right-1.5 shadow-sm"
                      >
                        <Trash2 />
                      </Button>
                    )
                  )}
                  <figcaption className="text-xs">
                    {e.descripcion && <span className="block font-medium">{e.descripcion}</span>}
                    {observacion && <span className="block text-muted-foreground">Sobre: {observacion.descripcion}</span>}
                    <span className="block text-muted-foreground">
                      {fechaHoraCaptura(e.fechaCaptura)} · {tamanoLegible(e.tamanoBytes)}
                    </span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        )}

        {/* Foto elegida, lista para describir y subir */}
        {pendiente && (
          <div className="grid gap-4 rounded-lg border-2 border-primary/30 bg-accent/40 p-4 sm:grid-cols-[180px_1fr]">
            <img src={pendiente.url} alt="Vista previa" className="aspect-[4/3] w-full rounded-lg object-cover" />
            <div className="grid content-start gap-3">
              <p className="text-xs text-muted-foreground">
                {tamanoLegible(pendiente.tamanoOriginal)} → {tamanoLegible(pendiente.blob.size)} después de comprimir
              </p>
              <Campo etiqueta="Descripción" opcional>
                <Input
                  maxLength={300}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Compuerta de captación con fuga"
                />
              </Campo>
              {enviadas.length > 0 && (
                <Campo etiqueta="Relacionada con la observación" opcional>
                  <SelectNativo value={observacionId} onChange={(e) => setObservacionId(e.target.value)}>
                    <option value="">Ninguna (foto general de la visita)</option>
                    {enviadas.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.descripcion}
                      </option>
                    ))}
                  </SelectNativo>
                </Campo>
              )}
              <div className="flex flex-wrap gap-2">
                <Button size="lg" onClick={() => void subir()} disabled={subiendo}>
                  <Upload /> {subiendo ? 'Guardando…' : 'Guardar foto'}
                </Button>
                <Button variant="ghost" size="lg" onClick={() => setPendiente(null)} disabled={subiendo}>
                  Descartar
                </Button>
              </div>
            </div>
          </div>
        )}

        {error && <MensajeError>{error}</MensajeError>}

        {!pendiente &&
          (lleno ? (
            <p className="text-sm text-muted-foreground">Llegaste al máximo de {MAX_FOTOS} fotos para esta visita.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {/* En el celular, "capture" abre directamente la cámara trasera */}
              <Button size="lg" variant="outline" disabled={procesando} onClick={() => camara.current?.click()}>
                <Camera /> {procesando ? 'Procesando…' : 'Tomar foto'}
              </Button>
              <Button size="lg" variant="outline" disabled={procesando} onClick={() => galeria.current?.click()}>
                <ImagePlus /> Elegir de la galería
              </Button>
              <input
                ref={camara}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => {
                  void elegida(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <input
                ref={galeria}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  void elegida(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          ))}
      </CardContent>
    </Card>
  );
}
