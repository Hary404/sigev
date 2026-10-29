import { useState, type ReactNode } from 'react';
import { CheckCircle2, LocateFixed, Save, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AsistentesCampo } from '@/components/AsistentesCampo';
import { Campo } from '@/components/Campo';
import { MensajeError } from '@/components/MensajeError';
import { avisarRegistro } from '@/lib/avisos';
import { celebrar } from '@/lib/celebracion';
import { registrar, type DatosRegistro } from '@/lib/registroCampo';
import { horaCorta } from '@/lib/fechas';
import { cn } from '@/lib/utils';
import {
  IDENTIFICACIONES_ETNICAS,
  NOMBRE_ESTADO_GENERAL,
  VERIFICACIONES,
  type Asistente,
  type EstadoGeneral,
  type VisitaDetalle,
} from '@/types';

const ESTADOS_GENERALES = Object.keys(NOMBRE_ESTADO_GENERAL) as EstadoGeneral[];

// Color de cada opción de estado general cuando está seleccionada.
const COLOR_ESTADO_GENERAL: Record<EstadoGeneral, string> = {
  SIN_NOVEDADES: 'border-green-600 bg-green-50 text-green-800 dark:bg-green-950/60 dark:text-green-200',
  CON_NOVEDADES: 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
  CRITICO: 'border-red-600 bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-200',
};

// Título de cada bloque del formulario, en el mismo orden del informe de comisión.
function Bloque({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t pt-5 first:border-t-0 first:pt-0">
      <div>
        <h3 className="font-heading text-sm font-bold">{titulo}</h3>
        {descripcion && <p className="text-xs text-muted-foreground">{descripcion}</p>}
      </div>
      {children}
    </section>
  );
}

const aNumero = (texto: string) => (texto.trim() === '' ? null : Math.max(0, Math.round(Number(texto))));
const texto = (valor: string) => valor.trim() || null;

interface Props {
  visita: VisitaDetalle;
  onActualizada: (visita: VisitaDetalle) => void;
}

// Formulario del técnico para registrar la ejecución de la visita en campo (HU-08).
// Recoge también lo que pide el informe de comisión (formato IPSE-TH-F74).
export function RegistroVisitaForm({ visita, onActualizada }: Props) {
  const [latitud, setLatitud] = useState<number | null>(visita.latitud);
  const [longitud, setLongitud] = useState<number | null>(visita.longitud);
  const [precision, setPrecision] = useState<number | null>(null);
  const [asistentes, setAsistentes] = useState<Asistente[]>(visita.asistentes ?? []);
  const [equipos, setEquipos] = useState(visita.equiposUtilizados ?? '');
  const [etnica, setEtnica] = useState(visita.identificacionEtnica ?? '');
  const [ordenPublico, setOrdenPublico] = useState(visita.ordenPublico ?? '');
  const [situacion, setSituacion] = useState(visita.situacionEncontrada ?? '');
  const [actividades, setActividades] = useState(visita.actividades ?? '');
  const [verificaciones, setVerificaciones] = useState<string[]>(visita.verificaciones ?? []);
  const [instaladas, setInstaladas] = useState(visita.solucionesInstaladas?.toString() ?? '');
  const [verificadas, setVerificadas] = useState(visita.solucionesVerificadas?.toString() ?? '');
  const [avance, setAvance] = useState<number | null>(visita.avanceObservado);
  const [estadoGeneral, setEstadoGeneral] = useState<EstadoGeneral | null>(visita.estadoGeneral);
  const [conclusion, setConclusion] = useState(visita.conclusion ?? '');
  const [recomendaciones, setRecomendaciones] = useState(visita.recomendaciones ?? '');

  const [ubicando, setUbicando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [intentoFinalizar, setIntentoFinalizar] = useState(false);
  const [guardadoA, setGuardadoA] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Verificaciones del catálogo más las que ya tuviera la visita y no estén en él.
  const opcionesVerificacion = [...VERIFICACIONES, ...verificaciones.filter((v) => !VERIFICACIONES.some((c) => c === v))];
  const muestreoInvalido = aNumero(verificadas) !== null && aNumero(instaladas) !== null && aNumero(verificadas)! > aNumero(instaladas)!;

  // Campos obligatorios para finalizar que aún están vacíos (HU-08, CA3).
  // RN-04 (la fecha de ejecución y el objetivo ya existen: se fijan al iniciar y al programar la visita)
  const faltan = [
    ...(actividades.trim() ? [] : ['actividades realizadas']),
    ...(estadoGeneral ? [] : ['estado general']),
    ...(conclusion.trim() ? [] : ['conclusión']),
  ];

  function datos(): DatosRegistro {
    return {
      latitud,
      longitud,
      asistentes: asistentes
        .map((a) => ({ nombre: a.nombre.trim(), cargo: a.cargo.trim(), entidad: a.entidad.trim() }))
        .filter((a) => a.nombre.length >= 2),
      equiposUtilizados: texto(equipos),
      identificacionEtnica: texto(etnica),
      ordenPublico: texto(ordenPublico),
      situacionEncontrada: texto(situacion),
      actividades: texto(actividades),
      verificaciones,
      solucionesInstaladas: aNumero(instaladas),
      solucionesVerificadas: aNumero(verificadas),
      avanceObservado: avance,
      estadoGeneral,
      conclusion: texto(conclusion),
      recomendaciones: texto(recomendaciones),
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
    if (muestreoInvalido) {
      setError('Las soluciones verificadas no pueden ser más que las instaladas.');
      return;
    }
    setEnviando(true);
    try {
      const actualizada = await registrar(visita, { tipo: 'REGISTRO', datos: datos() });
      onActualizada(actualizada);
      setGuardadoA(horaCorta(new Date().toISOString()));
      avisarRegistro('Borrador guardado', `${visita.codigo} · puedes seguir después`);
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
    if (muestreoInvalido) {
      setError('Las soluciones verificadas no pueden ser más que las instaladas.');
      return;
    }
    if (faltan.length === 0) setConfirmando(true);
  }

  async function finalizar() {
    setError(null);
    setEnviando(true);
    try {
      const actualizada = await registrar(visita, { tipo: 'FINALIZAR', datos: datos() });
      onActualizada(actualizada);
      celebrar(
        'Visita finalizada',
        navigator.onLine
          ? `${visita.codigo} queda lista para la revisión del coordinador.`
          : `${visita.codigo} se enviará al coordinador cuando vuelva la señal.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo finalizar la visita');
      setConfirmando(false);
    } finally {
      setEnviando(false);
    }
  }

  const marcarFaltante = (campo: string) => intentoFinalizar && faltan.includes(campo);
  const alternar = (v: string) =>
    setVerificaciones((lista) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-bold">Registro en campo</CardTitle>
        <CardDescription>
          Iniciada a las {visita.horaInicio ? horaCorta(visita.horaInicio) : '—'}. Puedes guardar un borrador y seguir
          después. Con estos datos se arma el informe de comisión.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-5">
        <Bloque titulo="Ubicación y asistentes">
          <div className="grid gap-1.5 text-sm">
            <span className="font-medium">Ubicación de la visita</span>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="outline" size="lg" onClick={capturarUbicacion} disabled={ubicando}>
                <LocateFixed />{' '}
                {ubicando ? 'Obteniendo ubicación…' : latitud !== null ? 'Actualizar ubicación' : 'Usar mi ubicación'}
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

          <div className="grid gap-1.5 text-sm">
            <span className="font-medium">Asistentes y personas entrevistadas</span>
            <AsistentesCampo
              asistentes={asistentes}
              onCambio={setAsistentes}
              yo={{ nombre: visita.tecnico.nombre, cargo: visita.tecnico.cargo ?? '', entidad: 'IPSE' }}
            />
          </div>
        </Bloque>

        <Bloque titulo="Caracterización" descripcion="Condiciones del sitio y de la comisión.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Equipos utilizados" opcional>
              <Input value={equipos} onChange={(e) => setEquipos(e.target.value)} placeholder="Multímetro, pinza amperimétrica" />
            </Campo>
            <Campo etiqueta="Identificación étnica" opcional>
              <Input list="etnias" value={etnica} onChange={(e) => setEtnica(e.target.value)} placeholder="N/A" />
              <datalist id="etnias">
                {IDENTIFICACIONES_ETNICAS.map((e) => (
                  <option key={e} value={e} />
                ))}
              </datalist>
            </Campo>
            <Campo etiqueta="Orden público" opcional className="sm:col-span-2">
              <Input
                value={ordenPublico}
                onChange={(e) => setOrdenPublico(e.target.value)}
                placeholder="No se presentaron problemas de orden público."
              />
            </Campo>
            <Campo etiqueta="Descripción de la situación encontrada" opcional className="sm:col-span-2">
              <Textarea value={situacion} onChange={(e) => setSituacion(e.target.value)} placeholder="Normal, sin novedades." />
            </Campo>
          </div>
        </Bloque>

        <Bloque titulo="Actividades realizadas">
          <Campo etiqueta="¿Qué se hizo en la visita?" ayuda="Puedes contarlo por días o por momentos de la visita.">
            <Textarea
              value={actividades}
              onChange={(e) => setActividades(e.target.value)}
              aria-invalid={marcarFaltante('actividades realizadas') || undefined}
              className="min-h-28"
              placeholder="Recorrido por las viviendas beneficiarias con el contratista de obra y la interventoría…"
            />
          </Campo>

          <fieldset className="grid gap-1.5 text-sm">
            <legend className="mb-1.5 font-medium">
              Verificaciones realizadas <span className="font-normal text-muted-foreground">(opcional)</span>
            </legend>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {opcionesVerificacion.map((v) => (
                <label
                  key={v}
                  className={cn(
                    'flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 transition-colors',
                    verificaciones.includes(v) ? 'border-primary bg-accent/60' : 'hover:bg-muted',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={verificaciones.includes(v)}
                    onChange={() => alternar(v)}
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                  />
                  <span>{v}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Soluciones instaladas a la fecha" opcional>
              <Input type="number" inputMode="numeric" min={0} value={instaladas} onChange={(e) => setInstaladas(e.target.value)} />
            </Campo>
            <Campo
              etiqueta="Soluciones verificadas (muestreo)"
              opcional
              ayuda={muestreoInvalido ? 'No pueden ser más que las instaladas.' : undefined}
            >
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                value={verificadas}
                aria-invalid={muestreoInvalido || undefined}
                onChange={(e) => setVerificadas(e.target.value)}
              />
            </Campo>
          </div>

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
        </Bloque>

        <Bloque titulo="Resultados">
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

          <Campo etiqueta="Conclusiones" ayuda="Resume lo encontrado y lo más importante para el coordinador.">
            <Textarea
              value={conclusion}
              onChange={(e) => setConclusion(e.target.value)}
              aria-invalid={marcarFaltante('conclusión') || undefined}
              className="min-h-28"
              placeholder="La central opera con normalidad; se recomienda revisar el banco de baterías en la próxima visita."
            />
          </Campo>

          <Campo etiqueta="Recomendaciones (acción de mejora)" opcional>
            <Textarea
              value={recomendaciones}
              onChange={(e) => setRecomendaciones(e.target.value)}
              placeholder="N/A"
            />
          </Campo>
        </Bloque>

        {intentoFinalizar && faltan.length > 0 && (
          <MensajeError>Para finalizar la visita falta: {faltan.join(', ')}.</MensajeError>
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
