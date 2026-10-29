import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Campo } from '@/components/Campo';
import { EstadoBadge } from '@/components/EstadoBadge';
import { MensajeError } from '@/components/MensajeError';
import { SelectNativo } from '@/components/SelectNativo';
import { useEnLinea } from '@/hooks/useEnLinea';
import { avisar, avisarRegistro } from '@/lib/avisos';
import { confirmar } from '@/lib/confirmar';
import { api } from '@/lib/api';
import { TONO_IMPORTANCIA } from '@/lib/estados';
import { registrar } from '@/lib/registroCampo';
import { cn } from '@/lib/utils';
import {
  NOMBRE_CATEGORIA,
  NOMBRE_IMPORTANCIA,
  type CategoriaObservacion,
  type Importancia,
  type Observacion,
  type VisitaDetalle,
} from '@/types';

const CATEGORIAS = Object.keys(NOMBRE_CATEGORIA) as CategoriaObservacion[];
const IMPORTANCIAS = Object.keys(NOMBRE_IMPORTANCIA) as Importancia[];

const ETIQUETA_IMPORTANCIA: Record<Importancia, string> = { BAJA: 'Baja', MEDIA: 'Media', ALTA: 'Alta' };

// Color de cada nivel de importancia cuando está seleccionado.
const COLOR_IMPORTANCIA: Record<Importancia, string> = {
  BAJA: 'border-foreground/40 bg-muted',
  MEDIA: 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
  ALTA: 'border-red-600 bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-200',
};

interface FormProps {
  visita: VisitaDetalle;
  observacion?: Observacion; // si llega, se edita; si no, se crea
  onGuardada: (o: Observacion) => void;
  onCancelar: () => void;
}

// Formulario corto para una observación (descripción, categoría, importancia y recomendación).
function ObservacionForm({ visita, observacion, onGuardada, onCancelar }: FormProps) {
  const [descripcion, setDescripcion] = useState(observacion?.descripcion ?? '');
  const [categoria, setCategoria] = useState<CategoriaObservacion>(observacion?.categoria ?? 'EQUIPOS');
  const [importancia, setImportancia] = useState<Importancia>(observacion?.importancia ?? 'MEDIA');
  const [recomendacion, setRecomendacion] = useState(observacion?.recomendacion ?? '');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      const datos = { descripcion, categoria, importancia, recomendacion: recomendacion.trim() || null };
      if (observacion) {
        // Editar necesita conexión
        const cuerpo = JSON.stringify(datos);
        onGuardada(
          await api<Observacion>(`/visitas/${visita.id}/observaciones/${observacion.id}`, { method: 'PATCH', body: cuerpo }),
        );
      } else {
        // Nueva: con o sin conexión; si no hay señal queda en la cola (HU-12)
        const nueva = await registrar(visita, { tipo: 'OBSERVACION', datos });
        const agregada = nueva.observaciones.find((o) => !visita.observaciones.some((x) => x.id === o.id));
        if (agregada) onGuardada(agregada);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la observación');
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
      className="grid gap-4 rounded-lg border-2 border-primary/30 bg-accent/40 p-4"
    >
      <Campo etiqueta="¿Qué observaste?">
        <Textarea
          required
          minLength={5}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Fuga en la compuerta de captación"
        />
      </Campo>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Categoría">
          <SelectNativo value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaObservacion)}>
            {CATEGORIAS.map((c) => (
              <option key={c} value={c}>
                {NOMBRE_CATEGORIA[c]}
              </option>
            ))}
          </SelectNativo>
        </Campo>

        <fieldset className="grid gap-1.5 text-sm">
          <legend className="mb-1.5 font-medium">Importancia</legend>
          <div className="grid grid-cols-3 gap-2">
            {IMPORTANCIAS.map((i) => (
              <button
                key={i}
                type="button"
                aria-pressed={importancia === i}
                onClick={() => setImportancia(i)}
                className={cn(
                  'h-9 rounded-lg border-2 text-sm font-medium transition-colors',
                  importancia === i ? COLOR_IMPORTANCIA[i] : 'border-input bg-card hover:bg-muted',
                )}
              >
                {ETIQUETA_IMPORTANCIA[i]}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <Campo etiqueta="Recomendación" opcional>
        <Textarea
          value={recomendacion}
          onChange={(e) => setRecomendacion(e.target.value)}
          placeholder="Reparar o reemplazar el sello de la compuerta."
        />
      </Campo>

      {error && <MensajeError>{error}</MensajeError>}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" size="lg" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" disabled={enviando}>
          {enviando ? 'Guardando…' : observacion ? 'Guardar cambios' : 'Agregar observación'}
        </Button>
      </div>
    </form>
  );
}

interface Props {
  visita: VisitaDetalle;
  observaciones: Observacion[];
  onCambio: (observaciones: Observacion[]) => void;
}

// Lista editable de observaciones mientras la visita está en curso (HU-09).
export function ObservacionesRegistro({ visita, observaciones, onCambio }: Props) {
  const enLinea = useEnLinea();
  // null: sin formulario · 'nueva': agregar · id: editar esa observación
  const [editando, setEditando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function guardada(o: Observacion) {
    const existe = observaciones.some((x) => x.id === o.id);
    onCambio(existe ? observaciones.map((x) => (x.id === o.id ? o : x)) : [...observaciones, o]);
    setEditando(null);
    avisarRegistro(existe ? 'Observación actualizada' : 'Observación agregada');
  }

  async function eliminar(o: Observacion) {
    const ok = await confirmar({
      titulo: '¿Quitar esta observación?',
      descripcion: `«${o.descripcion}» se eliminará de la visita.`,
      textoConfirmar: 'Quitar',
      peligro: true,
    });
    if (!ok) return;
    setError(null);
    try {
      await api(`/visitas/${visita.id}/observaciones/${o.id}`, { method: 'DELETE' });
      onCambio(observaciones.filter((x) => x.id !== o.id));
      avisar.exito('Observación quitada');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar la observación');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-bold">Observaciones ({observaciones.length})</CardTitle>
        <CardDescription>
          Situaciones encontradas en el sitio que requieren atención o seguimiento.
          {!enLinea && ' Sin conexión puedes agregar observaciones; para editarlas o quitarlas necesitas señal.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {observaciones.length === 0 && editando !== 'nueva' && (
          <p className="rounded-lg border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">
            Aún no has registrado observaciones.
          </p>
        )}

        {observaciones.map((o) =>
          editando === o.id ? (
            <ObservacionForm
              key={o.id}
              visita={visita}
              observacion={o}
              onGuardada={guardada}
              onCancelar={() => setEditando(null)}
            />
          ) : (
            <div key={o.id} className="rounded-lg border p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{o.descripcion}</p>
                {o.pendiente ? (
                  <EstadoBadge tono="violeta">Por sincronizar</EstadoBadge>
                ) : (
                  enLinea && (
                    <div className="flex shrink-0 gap-1">
                      <Button variant="ghost" size="icon-sm" aria-label="Editar observación" onClick={() => setEditando(o.id)}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Quitar observación" onClick={() => void eliminar(o)}>
                        <Trash2 />
                      </Button>
                    </div>
                  )
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge variant="outline">{NOMBRE_CATEGORIA[o.categoria]}</Badge>
                <EstadoBadge tono={TONO_IMPORTANCIA[o.importancia]}>{NOMBRE_IMPORTANCIA[o.importancia]}</EstadoBadge>
              </div>
              {o.recomendacion && <p className="mt-2 text-sm text-muted-foreground">Recomendación: {o.recomendacion}</p>}
            </div>
          ),
        )}

        {editando === 'nueva' && (
          <ObservacionForm visita={visita} onGuardada={guardada} onCancelar={() => setEditando(null)} />
        )}

        {error && <MensajeError>{error}</MensajeError>}

        {editando === null && (
          <Button variant="outline" size="lg" className="w-full sm:w-fit" onClick={() => setEditando('nueva')}>
            <Plus /> Agregar observación
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
