import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Campo } from '@/components/Campo';
import { FotoEvidencia } from '@/components/FotoEvidencia';
import { MensajeError } from '@/components/MensajeError';
import { SelectNativo } from '@/components/SelectNativo';
import { api } from '@/lib/api';
import { fechaHoraCaptura } from '@/lib/fechas';
import { comprimirImagen, tamanoLegible } from '@/lib/imagenes';
import type { Evidencia, Observacion } from '@/types';

const MAX_FOTOS = 20; // RN-09; el servidor aplica el mismo límite

// Foto ya comprimida que todavía no se ha subido.
interface Pendiente {
  blob: Blob;
  url: string; // vista previa local
  fechaCaptura: string;
  tamanoOriginal: number;
}

interface Props {
  visitaId: string;
  evidencias: Evidencia[];
  observaciones: Observacion[];
  onCambio: (evidencias: Evidencia[]) => void;
}

// Fotos de evidencia mientras la visita está en curso (HU-09).
export function EvidenciasRegistro({ visitaId, evidencias, observaciones, onCambio }: Props) {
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
      const params = new URLSearchParams({ fechaCaptura: pendiente.fechaCaptura });
      if (descripcion.trim()) params.set('descripcion', descripcion.trim());
      if (observacionId) params.set('observacionId', observacionId);

      const nueva = await api<Evidencia>(`/visitas/${visitaId}/evidencias?${params.toString()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/jpeg' },
        body: pendiente.blob,
      });
      onCambio([...evidencias, nueva]);
      setPendiente(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir la foto');
    } finally {
      setSubiendo(false);
    }
  }

  async function eliminar(e: Evidencia) {
    if (!window.confirm('¿Quitar esta foto de la visita?')) return;
    setError(null);
    try {
      await api(`/visitas/${visitaId}/evidencias/${e.id}`, { method: 'DELETE' });
      onCambio(evidencias.filter((x) => x.id !== e.id));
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
        <CardDescription>Las fotos se reducen antes de subirlas para ahorrar datos.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {evidencias.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {evidencias.map((e) => {
              const observacion = observaciones.find((o) => o.id === e.observacionId);
              return (
                <figure key={e.id} className="relative grid content-start gap-1.5">
                  <FotoEvidencia visitaId={visitaId} evidencia={e} />
                  <Button
                    variant="secondary"
                    size="icon-sm"
                    aria-label="Quitar foto"
                    onClick={() => void eliminar(e)}
                    className="absolute top-1.5 right-1.5 shadow-sm"
                  >
                    <Trash2 />
                  </Button>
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
              {observaciones.length > 0 && (
                <Campo etiqueta="Relacionada con la observación" opcional>
                  <SelectNativo value={observacionId} onChange={(e) => setObservacionId(e.target.value)}>
                    <option value="">Ninguna (foto general de la visita)</option>
                    {observaciones.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.descripcion}
                      </option>
                    ))}
                  </SelectNativo>
                </Campo>
              )}
              <div className="flex flex-wrap gap-2">
                <Button size="lg" onClick={() => void subir()} disabled={subiendo}>
                  <Upload /> {subiendo ? 'Subiendo…' : 'Guardar foto'}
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
