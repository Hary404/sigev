import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Campo } from '@/components/Campo';
import { MensajeError } from '@/components/MensajeError';
import { SelectNativo } from '@/components/SelectNativo';
import { api } from '@/lib/api';
import { hoyLocal } from '@/lib/fechas';
import {
  NOMBRE_TIPO_VISITA,
  type Proyecto,
  type TecnicoOpcion,
  type TipoVisita,
  type VisitaResumen,
} from '@/types';

const TIPOS = Object.keys(NOMBRE_TIPO_VISITA) as TipoVisita[];

interface Props {
  visita?: VisitaResumen; // si llega, se reprograma; si no, se programa una nueva
  onGuardado: (visita: VisitaResumen) => void;
  onCancelar: () => void;
}

export function VisitaForm({ visita, onGuardado, onCancelar }: Props) {
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [tecnicos, setTecnicos] = useState<TecnicoOpcion[]>([]);

  const [proyectoId, setProyectoId] = useState(visita?.proyecto.id ?? '');
  const [tecnicoId, setTecnicoId] = useState(visita?.tecnico.id ?? '');
  const [tipo, setTipo] = useState<TipoVisita>(visita?.tipo ?? 'SEGUIMIENTO_OBRA');
  const [fecha, setFecha] = useState(visita?.fechaProgramada.slice(0, 10) ?? '');
  const [objetivo, setObjetivo] = useState(visita?.objetivo ?? '');
  const [instrucciones, setInstrucciones] = useState(visita?.instrucciones ?? '');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Carga los proyectos (sin los finalizados) y los técnicos activos para las listas.
  const proyectoActual = visita?.proyecto.id;
  useEffect(() => {
    Promise.all([api<Proyecto[]>('/proyectos'), api<TecnicoOpcion[]>('/visitas/tecnicos')])
      .then(([listaProyectos, listaTecnicos]) => {
        setProyectos(listaProyectos.filter((p) => p.estado !== 'FINALIZADO' || p.id === proyectoActual));
        setTecnicos(listaTecnicos);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar las opciones'));
  }, [proyectoActual]);

  const proyecto = proyectos.find((p) => p.id === proyectoId);

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      const datos = {
        tecnicoId,
        tipo,
        fechaProgramada: fecha,
        objetivo,
        instrucciones: instrucciones.trim() || null,
      };
      const guardada = visita
        ? await api<VisitaResumen>(`/visitas/${visita.id}`, { method: 'PATCH', body: JSON.stringify(datos) })
        : await api<VisitaResumen>('/visitas', { method: 'POST', body: JSON.stringify({ ...datos, proyectoId }) });
      onGuardado(guardada);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la visita');
    } finally {
      setEnviando(false);
    }
  }

  // Texto de ayuda bajo la lista de proyectos.
  const ayudaProyecto = visita
    ? 'El proyecto no se puede cambiar al reprogramar.'
    : proyecto
      ? `${proyecto._count?.visitas ?? 0} visita(s) anteriores en este proyecto.`
      : undefined;

  return (
    <Card>
      <form
        className="contents"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
      >
        <CardHeader>
          <CardTitle className="text-lg font-bold">
            {visita ? `Reprogramar ${visita.codigo}` : 'Programar visita técnica'}
          </CardTitle>
          <CardDescription>Todos los campos son obligatorios, excepto las instrucciones.</CardDescription>
        </CardHeader>

        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Proyecto de referencia" ayuda={ayudaProyecto} className="sm:col-span-2">
            <SelectNativo required disabled={!!visita} value={proyectoId} onChange={(e) => setProyectoId(e.target.value)}>
              <option value="">Selecciona un proyecto…</option>
              {proyectos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} · {p.nombre} – {p.municipio} ({p.departamento})
                </option>
              ))}
            </SelectNativo>
          </Campo>

          <Campo etiqueta="Tipo de visita">
            <SelectNativo value={tipo} onChange={(e) => setTipo(e.target.value as TipoVisita)}>
              {TIPOS.map((t) => (
                <option key={t} value={t}>
                  {NOMBRE_TIPO_VISITA[t]}
                </option>
              ))}
            </SelectNativo>
          </Campo>

          <Campo etiqueta="Fecha programada">
            <Input type="date" required min={hoyLocal()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </Campo>

          <Campo etiqueta="Técnico asignado" className="sm:col-span-2">
            <SelectNativo required value={tecnicoId} onChange={(e) => setTecnicoId(e.target.value)}>
              <option value="">Selecciona un técnico…</option>
              {tecnicos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre} — {t.visitasPendientes} visita(s) pendiente(s)
                </option>
              ))}
            </SelectNativo>
          </Campo>

          <Campo etiqueta="Objetivo de la visita" className="sm:col-span-2">
            <Textarea
              required
              minLength={10}
              value={objetivo}
              onChange={(e) => setObjetivo(e.target.value)}
              placeholder="Verificar el avance de la instalación de paneles y el estado del banco de baterías."
            />
          </Campo>

          <Campo etiqueta="Instrucciones para el técnico" opcional className="sm:col-span-2">
            <Textarea value={instrucciones} onChange={(e) => setInstrucciones(e.target.value)} />
          </Campo>

          {error && (
            <div className="sm:col-span-2">
              <MensajeError>{error}</MensajeError>
            </div>
          )}
        </CardContent>

        <CardFooter className="justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button type="submit" size="lg" disabled={enviando}>
            {enviando ? 'Guardando…' : visita ? 'Guardar cambios' : 'Programar visita'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
