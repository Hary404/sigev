import { useState } from 'react';
import { CalendarClock, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Campo } from '@/components/Campo';
import { EstadoBadge } from '@/components/EstadoBadge';
import { MensajeError } from '@/components/MensajeError';
import { SelectNativo } from '@/components/SelectNativo';
import { useEnLinea } from '@/hooks/useEnLinea';
import { avisar, avisarRegistro } from '@/lib/avisos';
import { confirmar } from '@/lib/confirmar';
import { api } from '@/lib/api';
import { formatoFecha } from '@/lib/fechas';
import { registrar } from '@/lib/registroCampo';
import type { Compromiso, Observacion, VisitaDetalle } from '@/types';

// Responsables frecuentes que se sugieren al escribir (se puede escribir cualquier otro).
const RESPONSABLES_SUGERIDOS = ['Contratista del proyecto', 'Operador local', 'Comunidad beneficiaria', 'Coordinación IPSE'];

interface FormProps {
  visita: VisitaDetalle;
  fechaVisita: string; // AAAA-MM-DD; la fecha límite no puede ser anterior (RN-06)
  observaciones: Observacion[];
  compromiso?: Compromiso; // si llega, se edita; si no, se crea
  onGuardado: (c: Compromiso) => void;
  onCancelar: () => void;
}

function CompromisoForm({ visita, fechaVisita, observaciones, compromiso, onGuardado, onCancelar }: FormProps) {
  const [accion, setAccion] = useState(compromiso?.accion ?? '');
  const [responsable, setResponsable] = useState(compromiso?.responsable ?? '');
  const [fechaLimite, setFechaLimite] = useState(compromiso?.fechaLimite.slice(0, 10) ?? '');
  const [observacionId, setObservacionId] = useState(compromiso?.observacionId ?? '');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // Solo se puede vincular a observaciones que ya están en el servidor (las pendientes aún no tienen su id real).
  const enviadas = observaciones.filter((o) => !o.pendiente);

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      const datos = { accion, responsable, fechaLimite, observacionId: observacionId || null };
      if (compromiso) {
        // Editar necesita conexión
        const cuerpo = JSON.stringify(datos);
        onGuardado(
          await api<Compromiso>(`/visitas/${visita.id}/compromisos/${compromiso.id}`, { method: 'PATCH', body: cuerpo }),
        );
      } else {
        // Nuevo: con o sin conexión; si no hay señal queda en la cola (HU-12)
        const nueva = await registrar(visita, { tipo: 'COMPROMISO', datos });
        const agregado = nueva.compromisos.find((c) => !visita.compromisos.some((x) => x.id === c.id));
        if (agregado) onGuardado(agregado);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el compromiso');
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
      <Campo etiqueta="Acción a realizar">
        <Textarea
          required
          minLength={5}
          value={accion}
          onChange={(e) => setAccion(e.target.value)}
          placeholder="Reparar el sello de la compuerta de captación"
        />
      </Campo>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Responsable">
          <Input
            required
            minLength={3}
            list="responsables-sugeridos"
            value={responsable}
            onChange={(e) => setResponsable(e.target.value)}
            placeholder="Contratista del proyecto"
          />
          <datalist id="responsables-sugeridos">
            {RESPONSABLES_SUGERIDOS.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Campo>
        <Campo etiqueta="Fecha límite" ayuda={`Desde el ${formatoFecha(fechaVisita)}, fecha de la visita.`}>
          <Input type="date" required min={fechaVisita} value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} />
        </Campo>
      </div>

      {enviadas.length > 0 && (
        <Campo
          etiqueta="Surge de la observación"
          opcional
          ayuda={enviadas.length < observaciones.length ? 'Las observaciones por sincronizar aún no se pueden vincular.' : undefined}
        >
          <SelectNativo value={observacionId} onChange={(e) => setObservacionId(e.target.value)}>
            <option value="">Ninguna (compromiso general de la visita)</option>
            {enviadas.map((o) => (
              <option key={o.id} value={o.id}>
                {o.descripcion}
              </option>
            ))}
          </SelectNativo>
        </Campo>
      )}

      {error && <MensajeError>{error}</MensajeError>}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" size="lg" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" disabled={enviando}>
          {enviando ? 'Guardando…' : compromiso ? 'Guardar cambios' : 'Agregar compromiso'}
        </Button>
      </div>
    </form>
  );
}

interface Props {
  visita: VisitaDetalle;
  fechaVisita: string;
  compromisos: Compromiso[];
  observaciones: Observacion[];
  onCambio: (compromisos: Compromiso[]) => void;
}

// Lista editable de compromisos mientras la visita está en curso (HU-11).
export function CompromisosRegistro({ visita, fechaVisita, compromisos, observaciones, onCambio }: Props) {
  const enLinea = useEnLinea();
  // null: sin formulario · 'nuevo': agregar · id: editar ese compromiso
  const [editando, setEditando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function guardado(c: Compromiso) {
    const existe = compromisos.some((x) => x.id === c.id);
    const lista = existe ? compromisos.map((x) => (x.id === c.id ? c : x)) : [...compromisos, c];
    onCambio(lista.sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite)));
    setEditando(null);
    avisarRegistro(existe ? 'Compromiso actualizado' : 'Compromiso agregado');
  }

  async function eliminar(c: Compromiso) {
    const ok = await confirmar({
      titulo: '¿Quitar este compromiso?',
      descripcion: `«${c.accion}» se eliminará de la visita.`,
      textoConfirmar: 'Quitar',
      peligro: true,
    });
    if (!ok) return;
    setError(null);
    try {
      await api(`/visitas/${visita.id}/compromisos/${c.id}`, { method: 'DELETE' });
      onCambio(compromisos.filter((x) => x.id !== c.id));
      avisar.exito('Compromiso quitado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar el compromiso');
    }
  }

  const props = { visita, fechaVisita, observaciones, onGuardado: guardado, onCancelar: () => setEditando(null) };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-bold">Compromisos ({compromisos.length})</CardTitle>
        <CardDescription>
          Acciones acordadas en la visita, con su responsable y fecha límite.
          {!enLinea && ' Sin conexión puedes agregar compromisos; para editarlos o quitarlos necesitas señal.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {compromisos.length === 0 && editando !== 'nuevo' && (
          <p className="rounded-lg border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">
            Aún no has registrado compromisos.
          </p>
        )}

        {compromisos.map((c) => {
          if (editando === c.id) return <CompromisoForm key={c.id} compromiso={c} {...props} />;
          const observacion = observaciones.find((o) => o.id === c.observacionId);
          return (
            <div key={c.id} className="rounded-lg border p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{c.accion}</p>
                {c.pendiente ? (
                  <EstadoBadge tono="violeta">Por sincronizar</EstadoBadge>
                ) : (
                  enLinea && (
                    <div className="flex shrink-0 gap-1">
                      <Button variant="ghost" size="icon-sm" aria-label="Editar compromiso" onClick={() => setEditando(c.id)}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Quitar compromiso" onClick={() => void eliminar(c)}>
                        <Trash2 />
                      </Button>
                    </div>
                  )
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <UserRound className="size-3.5" /> {c.responsable}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="size-3.5" /> Vence el {formatoFecha(c.fechaLimite)}
                </span>
                <EstadoBadge tono="azul">Pendiente</EstadoBadge>
              </div>
              {observacion && <p className="mt-2 text-xs text-muted-foreground">Surge de: {observacion.descripcion}</p>}
            </div>
          );
        })}

        {editando === 'nuevo' && <CompromisoForm {...props} />}

        {error && <MensajeError>{error}</MensajeError>}

        {editando === null && (
          <Button variant="outline" size="lg" className="w-full sm:w-fit" onClick={() => setEditando('nuevo')}>
            <Plus /> Agregar compromiso
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
