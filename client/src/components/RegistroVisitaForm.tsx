import { useState } from 'react';
import { CheckCircle2, LocateFixed, Save, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Campo } from '@/components/Campo';
import { MensajeError } from '@/components/MensajeError';
import { api } from '@/lib/api';
import { horaCorta } from '@/lib/fechas';
import { cn } from '@/lib/utils';
import { NOMBRE_ESTADO_GENERAL, type EstadoGeneral, type VisitaDetalle } from '@/types';

const ESTADOS_GENERALES = Object.keys(NOMBRE_ESTADO_GENERAL) as EstadoGeneral[];

// Color de cada opción de estado general cuando está seleccionada.
const COLOR_ESTADO_GENERAL: Record<EstadoGeneral, string> = {
  SIN_NOVEDADES: 'border-green-600 bg-green-50 text-green-800 dark:bg-green-950/60 dark:text-green-200',
  CON_NOVEDADES: 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
  CRITICO: 'border-red-600 bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-200',
};

interface Props {
  visita: VisitaDetalle;
  onActualizada: (visita: VisitaDetalle) => void;
}

// Formulario del técnico para registrar la ejecución de la visita en campo (HU-08).
export function RegistroVisitaForm({ visita, onActualizada }: Props) {
  const [latitud, setLatitud] = useState<number | null>(visita.latitud);
  const [longitud, setLongitud] = useState<number | null>(visita.longitud);
  const [precision, setPrecision] = useState<number | null>(null);
  const [participantes, setParticipantes] = useState(visita.participantes ?? '');
  const [avance, setAvance] = useState<number | null>(visita.avanceObservado);
  const [estadoGeneral, setEstadoGeneral] = useState<EstadoGeneral | null>(visita.estadoGeneral);
  const [conclusion, setConclusion] = useState(visita.conclusion ?? '');

  const [ubicando, setUbicando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [intentoFinalizar, setIntentoFinalizar] = useState(false);
  const [guardadoA, setGuardadoA] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Campos obligatorios para finalizar que aún están vacíos (HU-08, CA3).
  const faltan = [
    ...(estadoGeneral ? [] : ['estado general']),
    ...(conclusion.trim() ? [] : ['conclusión']),
  ];

  function datos() {
    return {
      latitud,
      longitud,
      participantes: participantes.trim() || null,
      avanceObservado: avance,
      estadoGeneral,
      conclusion: conclusion.trim() || null,
    };
  }

  // Pide la ubicación al dispositivo; solo funciona si la persona concede el permiso (HU-08, CA2).
  function capturarUbicacion() {
    setError(null);
    if (!('geolocation' in navigator)) {
      setError('Este dispositivo no permite obtener la ubicación.');
      return;
    }
    setUbicando(true);
    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        setLatitud(Number(posicion.coords.latitude.toFixed(6)));
        setLongitud(Number(posicion.coords.longitude.toFixed(6)));
        setPrecision(Math.round(posicion.coords.accuracy));
        setUbicando(false);
      },
      (err) => {
        setError(
          err.code === err.PERMISSION_DENIED
            ? 'No diste permiso para usar la ubicación. Puedes activarlo en la configuración del navegador.'
            : 'No se pudo obtener la ubicación. Intenta de nuevo en un lugar más despejado.',
        );
        setUbicando(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function guardarBorrador() {
    setError(null);
    setEnviando(true);
    try {
      const actualizada = await api<VisitaDetalle>(`/visitas/${visita.id}/registro`, {
        method: 'PATCH',
        body: JSON.stringify(datos()),
      });
      onActualizada(actualizada);
      setGuardadoA(horaCorta(new Date().toISOString()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el borrador');
    } finally {
      setEnviando(false);
    }
  }

  // Primer clic: valida y pide confirmación. Segundo clic (confirmar): envía.
  function pedirFinalizar() {
    setIntentoFinalizar(true);
    setError(null);
    if (faltan.length === 0) setConfirmando(true);
  }

  async function finalizar() {
    setError(null);
    setEnviando(true);
    try {
      const actualizada = await api<VisitaDetalle>(`/visitas/${visita.id}/finalizar`, {
        method: 'POST',
        body: JSON.stringify(datos()),
      });
      onActualizada(actualizada);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo finalizar la visita');
      setConfirmando(false);
    } finally {
      setEnviando(false);
    }
  }

  const marcarFaltante = (campo: string) => intentoFinalizar && faltan.includes(campo);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-bold">Registro en campo</CardTitle>
        <CardDescription>
          Iniciada a las {visita.horaInicio ? horaCorta(visita.horaInicio) : '—'}. Puedes guardar un borrador y seguir
          después.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-5">
        {/* Ubicación */}
        <div className="grid gap-1.5 text-sm">
          <span className="font-medium">Ubicación de la visita</span>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" size="lg" onClick={capturarUbicacion} disabled={ubicando}>
              <LocateFixed /> {ubicando ? 'Obteniendo ubicación…' : latitud !== null ? 'Actualizar ubicación' : 'Usar mi ubicación'}
            </Button>
            {latitud !== null && longitud !== null && (
              <span className="text-muted-foreground tabular-nums">
                {latitud.toFixed(5)}, {longitud.toFixed(5)}
                {precision !== null && ` · precisión ±${precision} m`}
              </span>
            )}
          </div>
          <span className="text-xs text-muted-foreground">Se toma del GPS del dispositivo, con tu permiso.</span>
        </div>

        <Campo etiqueta="Participantes" opcional ayuda="Personas que acompañaron la visita, separadas por comas.">
          <Input
            value={participantes}
            onChange={(e) => setParticipantes(e.target.value)}
            placeholder="Operador local, representante comunitario"
          />
        </Campo>

        {/* Avance observado */}
        <div className="grid gap-1.5 text-sm">
          <div className="flex items-center justify-between">
            <label htmlFor="avance" className="font-medium">
              Avance observado <span className="font-normal text-muted-foreground">(opcional)</span>
            </label>
            <span className="font-heading text-lg font-bold tabular-nums">{avance === null ? '—' : `${avance} %`}</span>
          </div>
          <input
            id="avance"
            type="range"
            min={0}
            max={100}
            step={5}
            value={avance ?? 0}
            onChange={(e) => setAvance(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-primary"
          />
        </div>

        {/* Estado general: botones grandes, cómodos en celular */}
        <fieldset className="grid gap-1.5 text-sm">
          <legend className="mb-1.5 font-medium">Estado general</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {ESTADOS_GENERALES.map((e) => (
              <button
                key={e}
                type="button"
                aria-pressed={estadoGeneral === e}
                onClick={() => setEstadoGeneral(e)}
                className={cn(
                  'rounded-lg border-2 px-3 py-2.5 text-sm font-medium transition-colors',
                  estadoGeneral === e ? COLOR_ESTADO_GENERAL[e] : 'border-input bg-card hover:bg-muted',
                  marcarFaltante('estado general') && 'border-destructive',
                )}
              >
                {NOMBRE_ESTADO_GENERAL[e]}
              </button>
            ))}
          </div>
        </fieldset>

        <Campo etiqueta="Conclusión" ayuda="Resume lo encontrado y lo más importante para el coordinador.">
          <Textarea
            value={conclusion}
            onChange={(e) => setConclusion(e.target.value)}
            aria-invalid={marcarFaltante('conclusión') || undefined}
            className="min-h-28"
            placeholder="La central opera con normalidad; se recomienda revisar el banco de baterías en la próxima visita."
          />
        </Campo>

        {intentoFinalizar && faltan.length > 0 && (
          <MensajeError>Para finalizar la visita falta: {faltan.join(' y ')}.</MensajeError>
        )}
        {error && <MensajeError>{error}</MensajeError>}

        {confirmando && (
          <div className="rounded-lg border border-solar/50 bg-solar/10 p-4 text-sm">
            <p className="font-medium">¿Finalizar la visita?</p>
            <p className="mt-1 text-muted-foreground">
              Quedará registrada para revisión del coordinador y ya no podrás modificarla.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="lg" onClick={() => void finalizar()} disabled={enviando}>
                <CheckCircle2 /> {enviando ? 'Finalizando…' : 'Sí, finalizar'}
              </Button>
              <Button size="lg" variant="ghost" onClick={() => setConfirmando(false)} disabled={enviando}>
                Seguir editando
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      {!confirmando && (
        <CardFooter className="flex-wrap justify-between gap-2">
          <span className="text-xs text-muted-foreground">{guardadoA && `Borrador guardado a las ${guardadoA}`}</span>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="lg" onClick={() => void guardarBorrador()} disabled={enviando}>
              <Save /> {enviando ? 'Guardando…' : 'Guardar borrador'}
            </Button>
            <Button size="lg" onClick={pedirFinalizar} disabled={enviando}>
              <Send /> Finalizar visita
            </Button>
          </div>
        </CardFooter>
      )}
    </Card>
  );
}
