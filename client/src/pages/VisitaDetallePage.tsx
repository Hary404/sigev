import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  ExternalLink,
  HardHat,
  Play,
  MapPin,
  Navigation,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EstadoBadge } from '@/components/EstadoBadge';
import { MensajeError } from '@/components/MensajeError';
import { CompromisosRegistro } from '@/components/CompromisosRegistro';
import { EvidenciasRegistro } from '@/components/EvidenciasRegistro';
import { GaleriaEvidencias } from '@/components/GaleriaEvidencias';
import { ObservacionesRegistro } from '@/components/ObservacionesRegistro';
import { RegistroVisitaForm } from '@/components/RegistroVisitaForm';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import {
  TONO_ESTADO_COMPROMISO,
  TONO_ESTADO_GENERAL,
  TONO_ESTADO_VISITA,
  TONO_IMPORTANCIA,
} from '@/lib/estados';
import { fechaLarga, formatoFecha, hoyLocal, horaCorta } from '@/lib/fechas';
import {
  NOMBRE_CATEGORIA,
  NOMBRE_ESTADO_COMPROMISO,
  NOMBRE_ESTADO_GENERAL,
  NOMBRE_ESTADO_OBSERVACION,
  NOMBRE_ESTADO_VISITA,
  NOMBRE_IMPORTANCIA,
  NOMBRE_TIPO_VISITA,
  type Compromiso,
  type VisitaDetalle,
} from '@/types';

// Un dato con ícono y etiqueta pequeña encima.
function Dato({ icono: Icono, etiqueta, children }: { icono: LucideIcon; etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icono className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{etiqueta}</p>
        <div className="text-sm">{children}</div>
      </div>
    </div>
  );
}

// Enlace a Google Maps con un marcador en las coordenadas (gratis, no necesita clave de API).
// En el celular abre la app de Google Maps, desde donde el técnico puede trazar la ruta.
function enlaceMapa(lat: number, lon: number) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
}

// RN-07: un compromiso no cumplido cuya fecha límite ya pasó se muestra como vencido.
const estaVencido = (c: Compromiso) => c.estado !== 'CUMPLIDO' && c.fechaLimite.slice(0, 10) < hoyLocal();

// Detalle de una visita (HU-07). Lo usan el técnico (solo las suyas) y el coordinador.
export function VisitaDetallePage() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const esTecnico = usuario?.rol === 'TECNICO';
  const rutaVolver = esTecnico ? '/tecnico' : '/visitas';

  const [visita, setVisita] = useState<VisitaDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [iniciando, setIniciando] = useState(false);
  const [errorInicio, setErrorInicio] = useState<string | null>(null);

  useEffect(() => {
    api<VisitaDetalle>(`/visitas/${id}`)
      .then(setVisita)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar la visita'));
  }, [id]);

  // El técnico inicia la visita: pasa a "En curso" y se guarda la hora de inicio (HU-08, CA1).
  async function iniciar() {
    setErrorInicio(null);
    setIniciando(true);
    try {
      setVisita(await api<VisitaDetalle>(`/visitas/${id}/iniciar`, { method: 'POST' }));
    } catch (err) {
      setErrorInicio(err instanceof Error ? err.message : 'No se pudo iniciar la visita');
    } finally {
      setIniciando(false);
    }
  }

  const volver = (
    <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
      <Link to={rutaVolver}>
        <ArrowLeft /> {esTecnico ? 'Mis visitas' : 'Visitas'}
      </Link>
    </Button>
  );

  if (error) {
    return (
      <>
        {volver}
        <MensajeError>{error}</MensajeError>
      </>
    );
  }
  if (!visita) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Cargando visita…</p>;
  }

  const { proyecto } = visita;
  const iniciada = visita.estado !== 'PROGRAMADA';
  // El técnico registra mientras la visita está en curso.
  const registrando = esTecnico && visita.estado === 'EN_CURSO';
  // Solo se puede iniciar desde el día programado.
  const yaEsLaFecha = visita.fechaProgramada.slice(0, 10) <= hoyLocal();

  return (
    <>
      <div className="grid gap-2">
        {volver}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{visita.codigo}</h1>
            <p className="mt-1 text-sm text-muted-foreground first-letter:uppercase">
              {NOMBRE_TIPO_VISITA[visita.tipo]} · {fechaLarga(visita.fechaProgramada)}
            </p>
          </div>
          <EstadoBadge tono={TONO_ESTADO_VISITA[visita.estado]} className="px-3 py-1 text-sm">
            {NOMBRE_ESTADO_VISITA[visita.estado]}
          </EstadoBadge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Columna principal */}
        <div className="grid content-start gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold">Objetivo de la visita</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <p className="leading-relaxed">{visita.objetivo}</p>
              <div className="rounded-lg border-l-4 border-solar bg-solar/10 px-4 py-3">
                <p className="text-xs font-medium text-muted-foreground">Instrucciones del coordinador</p>
                <p className="mt-1 text-sm leading-relaxed">
                  {visita.instrucciones ?? 'Sin instrucciones adicionales.'}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Registro en campo: formulario mientras está en curso; resumen cuando ya se registró (HU-08) */}
          {registrando ? (
            <RegistroVisitaForm visita={visita} onActualizada={setVisita} />
          ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold">Registro en campo</CardTitle>
            </CardHeader>
            <CardContent>
              {!iniciada ? (
                <div className="flex flex-col items-center gap-3 py-4 text-center">
                  <ClipboardList className="size-8 text-muted-foreground" />
                  <p className="max-w-sm text-sm text-muted-foreground">
                    {!esTecnico
                      ? 'El técnico aún no ha iniciado el registro de esta visita.'
                      : yaEsLaFecha
                        ? 'Cuando llegues al sitio, inicia la visita para registrar lo observado.'
                        : `Podrás iniciar esta visita desde el ${formatoFecha(visita.fechaProgramada)}.`}
                  </p>
                  {esTecnico && yaEsLaFecha && (
                    <Button size="lg" onClick={() => void iniciar()} disabled={iniciando}>
                      <Play /> {iniciando ? 'Iniciando…' : 'Iniciar visita'}
                    </Button>
                  )}
                  {errorInicio && <MensajeError>{errorInicio}</MensajeError>}
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  <Dato icono={CalendarDays} etiqueta="Horario">
                    {visita.horaInicio ? horaCorta(visita.horaInicio) : '—'}
                    {' a '}
                    {visita.horaFin ? horaCorta(visita.horaFin) : 'en curso'}
                  </Dato>
                  <Dato icono={UserRound} etiqueta="Participantes">
                    {visita.participantes ?? '—'}
                  </Dato>
                  <Dato icono={Navigation} etiqueta="Ubicación registrada">
                    {visita.latitud !== null && visita.longitud !== null
                      ? `${visita.latitud.toFixed(4)}, ${visita.longitud.toFixed(4)}`
                      : 'No registrada'}
                  </Dato>
                  <Dato icono={ClipboardList} etiqueta="Estado general">
                    {visita.estadoGeneral ? (
                      <EstadoBadge tono={TONO_ESTADO_GENERAL[visita.estadoGeneral]}>
                        {NOMBRE_ESTADO_GENERAL[visita.estadoGeneral]}
                      </EstadoBadge>
                    ) : (
                      '—'
                    )}
                  </Dato>
                  {visita.avanceObservado !== null && (
                    <div className="sm:col-span-2">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Avance observado</span>
                        <span className="font-medium text-foreground tabular-nums">{visita.avanceObservado} %</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${visita.avanceObservado}%` }} />
                      </div>
                    </div>
                  )}
                  {visita.conclusion && (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-muted-foreground">Conclusión</p>
                      <p className="mt-1 text-sm leading-relaxed">{visita.conclusion}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
          )}

          {/* Mientras registra, el técnico edita observaciones y fotos (HU-09) */}
          {registrando && (
            <>
              <ObservacionesRegistro
                visitaId={visita.id}
                observaciones={visita.observaciones}
                onCambio={(observaciones) => setVisita((v) => v && { ...v, observaciones })}
              />
              <EvidenciasRegistro
                visitaId={visita.id}
                evidencias={visita.evidencias}
                observaciones={visita.observaciones}
                onCambio={(evidencias) => setVisita((v) => v && { ...v, evidencias })}
              />
              <CompromisosRegistro
                visitaId={visita.id}
                fechaVisita={visita.fechaProgramada.slice(0, 10)}
                compromisos={visita.compromisos}
                observaciones={visita.observaciones}
                onCambio={(compromisos) => setVisita((v) => v && { ...v, compromisos })}
              />
            </>
          )}

          {!registrando && visita.observaciones.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-bold">Observaciones ({visita.observaciones.length})</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {visita.observaciones.map((o) => (
                  <div key={o.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-medium">{o.descripcion}</p>
                      <span className="text-xs text-muted-foreground">{NOMBRE_ESTADO_OBSERVACION[o.estado]}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge variant="outline">{NOMBRE_CATEGORIA[o.categoria]}</Badge>
                      <EstadoBadge tono={TONO_IMPORTANCIA[o.importancia]}>{NOMBRE_IMPORTANCIA[o.importancia]}</EstadoBadge>
                    </div>
                    {o.recomendacion && (
                      <p className="mt-2 text-sm text-muted-foreground">Recomendación: {o.recomendacion}</p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {!registrando && visita.evidencias.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-bold">Evidencias fotográficas ({visita.evidencias.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <GaleriaEvidencias
                  visitaId={visita.id}
                  evidencias={visita.evidencias}
                  observaciones={visita.observaciones}
                />
              </CardContent>
            </Card>
          )}

          {!registrando && visita.compromisos.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-bold">Compromisos ({visita.compromisos.length})</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {visita.compromisos.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border p-3">
                    <div className="min-w-0">
                      <p className="font-medium">{c.accion}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {c.responsable} · vence el {formatoFecha(c.fechaLimite)}
                      </p>
                    </div>
                    {estaVencido(c) ? (
                      <EstadoBadge tono="rojo">Vencido</EstadoBadge>
                    ) : (
                      <EstadoBadge tono={TONO_ESTADO_COMPROMISO[c.estado]}>{NOMBRE_ESTADO_COMPROMISO[c.estado]}</EstadoBadge>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Columna lateral */}
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold">Proyecto</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div>
                <p className="font-semibold">{proyecto.codigo}</p>
                <p className="text-sm">{proyecto.nombre}</p>
              </div>
              <Dato icono={MapPin} etiqueta="Ubicación de referencia">
                {proyecto.municipio}, {proyecto.departamento}
                {proyecto.latitud !== null && proyecto.longitud !== null && (
                  <span className="block text-muted-foreground tabular-nums">
                    {proyecto.latitud.toFixed(4)}, {proyecto.longitud.toFixed(4)}
                  </span>
                )}
              </Dato>
              {proyecto.latitud !== null && proyecto.longitud !== null && (
                <Button variant="outline" asChild>
                  <a href={enlaceMapa(proyecto.latitud, proyecto.longitud)} target="_blank" rel="noreferrer">
                    <ExternalLink /> Ver en Google Maps
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold">Responsables</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Dato icono={HardHat} etiqueta="Técnico de campo">
                {visita.tecnico.nombre}
              </Dato>
              <Dato icono={UserRound} etiqueta="Coordinador que programó">
                {visita.coordinador.nombre}
              </Dato>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
