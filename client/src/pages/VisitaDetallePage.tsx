import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import {
  ArrowLeft,
  CheckCheck,
  CalendarDays,
  ClipboardList,
  ExternalLink,
  FileText,
  HardHat,
  Play,
  MapPin,
  Navigation,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AvisoDatosLocales } from '@/components/AvisoDatosLocales';
import { EstadoBadge } from '@/components/EstadoBadge';
import { MensajeError } from '@/components/MensajeError';
import { CompromisosLista } from '@/components/CompromisosLista';
import { CompromisosRegistro } from '@/components/CompromisosRegistro';
import { EvidenciasRegistro } from '@/components/EvidenciasRegistro';
import { GaleriaEvidencias } from '@/components/GaleriaEvidencias';
import { ObservacionesLista } from '@/components/ObservacionesLista';
import { ObservacionesRegistro } from '@/components/ObservacionesRegistro';
import { DetalleCargando } from '@/components/Cargando';
import { AntecedentesProyecto } from '@/components/AntecedentesProyecto';
import { RegistroVisitaForm } from '@/components/RegistroVisitaForm';
import { useAuth } from '@/hooks/useAuth';
import { useCola } from '@/hooks/useCola';
import { avisar, avisarRegistro } from '@/lib/avisos';
import { confirmar } from '@/lib/confirmar';
import { api } from '@/lib/api';
import { obtenerConRespaldo } from '@/lib/conRespaldo';
import { registrar } from '@/lib/registroCampo';
import {
  TONO_ESTADO_GENERAL,
  TONO_ESTADO_VISITA,
} from '@/lib/estados';
import { fechaHoraCaptura, fechaLarga, formatoFecha, hoyLocal, horaCorta } from '@/lib/fechas';
import { fechaLegalizacion } from '@/lib/festivos';
import {
  NOMBRE_ESTADO_GENERAL,
  NOMBRE_ESTADO_VISITA,
  NOMBRE_TIPO_VISITA,
  type Antecedentes,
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

// Detalle de una visita (HU-07). Lo usan el técnico (solo las suyas) y el coordinador.
export function VisitaDetallePage() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const esTecnico = usuario?.rol === 'TECNICO';
  const rutaVolver = esTecnico ? '/tecnico' : '/visitas';

  const [visita, setVisita] = useState<VisitaDetalle | null>(null);
  // Pendientes de visitas anteriores: se guardan aparte porque las respuestas al registrar no los traen.
  const [antecedentes, setAntecedentes] = useState<Antecedentes | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [iniciando, setIniciando] = useState(false);
  const [errorInicio, setErrorInicio] = useState<string | null>(null);
  const [revisando, setRevisando] = useState(false);
  const [errorRevision, setErrorRevision] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);

  // Cuando la cola termina de sincronizar se vuelve a cargar, para ver el estado real del servidor.
  const { ultimaSincronizacion } = useCola();

  // Con conexión se trae del servidor (y se guarda); sin conexión, de la copia del dispositivo (HU-12, CA2).
  useEffect(() => {
    obtenerConRespaldo<VisitaDetalle>(`/visitas/${id}`, `visita:${id}`)
      .then((resultado) => {
        setVisita(resultado.datos);
        setAntecedentes(resultado.datos.antecedentes ?? null);
        setGuardadoEn(resultado.guardadoEn);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar la visita'));
  }, [id, ultimaSincronizacion]);

  // El técnico inicia la visita: pasa a "En curso" y se guarda la hora de inicio (HU-08, CA1).
  async function iniciar() {
    if (!visita) return;
    setErrorInicio(null);
    setIniciando(true);
    try {
      setVisita(await registrar(visita, { tipo: 'INICIAR' })); // con o sin conexión (HU-12)
      avisarRegistro('Visita iniciada', `${visita.codigo} · hora de inicio registrada`);
    } catch (err) {
      setErrorInicio(err instanceof Error ? err.message : 'No se pudo iniciar la visita');
    } finally {
      setIniciando(false);
    }
  }

  // El coordinador valida el registro: pasa a "Revisada" y el técnico ya no puede modificarlo (HU-15, RN-10).
  async function marcarRevisada() {
    const ok = await confirmar({
      titulo: `¿Marcar ${visita?.codigo ?? 'la visita'} como revisada?`,
      descripcion: 'El técnico verá tu revisión y ya no podrá modificar el registro.',
      textoConfirmar: 'Marcar como revisada',
    });
    if (!ok) return;
    setErrorRevision(null);
    setRevisando(true);
    try {
      const revisada = await api<VisitaDetalle>(`/visitas/${id}/revisar`, { method: 'POST' });
      setVisita(revisada);
      avisar.exito('Visita revisada', `${revisada.codigo} quedó cerrada para el técnico.`);
    } catch (err) {
      setErrorRevision(err instanceof Error ? err.message : 'No se pudo marcar como revisada');
    } finally {
      setRevisando(false);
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
    return <DetalleCargando texto="Cargando visita…" />;
  }

  const { proyecto } = visita;
  const iniciada = visita.estado !== 'PROGRAMADA';
  // El técnico registra mientras la visita está en curso.
  const registrando = esTecnico && visita.estado === 'EN_CURSO';
  // Solo se puede iniciar desde el día programado.
  const yaEsLaFecha = visita.fechaProgramada.slice(0, 10) <= hoyLocal();
  // El coordinador hace seguimiento cuando el técnico ya entregó el registro (HU-16).
  const esCoordinador = usuario?.rol === 'COORDINADOR';
  const puedeGestionar = esCoordinador && (visita.estado === 'REGISTRADA' || visita.estado === 'REVISADA');
  // Informe de comisión (formato IPSE-TH-F74): disponible cuando el registro está terminado.
  const conInforme = visita.estado === 'REGISTRADA' || visita.estado === 'REVISADA';
  const legalizacion = fechaLegalizacion(visita.horaFin);

  return (
    <>
      {guardadoEn && <AvisoDatosLocales guardadoEn={guardadoEn} />}
      <div className="grid gap-2">
        {volver}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{visita.codigo}</h1>
            <p className="mt-1 text-sm text-muted-foreground first-letter:uppercase">
              {NOMBRE_TIPO_VISITA[visita.tipo]} · {fechaLarga(visita.fechaProgramada)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {conInforme && (
              <Button variant="outline" asChild>
                <Link to={`/visitas/${visita.id}/informe`}>
                  <FileText /> Informe de comisión
                </Link>
              </Button>
            )}
            <EstadoBadge tono={TONO_ESTADO_VISITA[visita.estado]} className="px-3 py-1 text-sm">
              {NOMBRE_ESTADO_VISITA[visita.estado]}
            </EstadoBadge>
          </div>
        </div>
        {conInforme && legalizacion && (
          <p className="text-sm text-muted-foreground">
            Legalizar el informe a más tardar el{' '}
            <span className={legalizacion < hoyLocal() ? 'font-medium text-destructive' : 'font-medium text-foreground'}>
              {fechaLarga(legalizacion)}
            </span>{' '}
            (3 días hábiles después de la visita).
          </p>
        )}
      </div>

      {/* Revisión del coordinador (HU-15) */}
      {esCoordinador && visita.estado === 'REGISTRADA' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-solar/50 bg-solar/10 p-4">
          <div>
            <p className="font-medium">Esta visita espera tu revisión</p>
            <p className="text-sm text-muted-foreground">
              Revisa el registro, las fotos y los compromisos. Al marcarla como revisada, el técnico ya no podrá
              modificarla.
            </p>
          </div>
          <Button size="lg" onClick={() => void marcarRevisada()} disabled={revisando}>
            <CheckCheck /> {revisando ? 'Guardando…' : 'Marcar como revisada'}
          </Button>
          {errorRevision && (
            <div className="w-full">
              <MensajeError>{errorRevision}</MensajeError>
            </div>
          )}
        </div>
      )}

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

          {antecedentes && <AntecedentesProyecto antecedentes={antecedentes} proyecto={visita.proyecto.codigo} />}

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
                  <Dato icono={UserRound} etiqueta="Asistentes">
                    {(visita.asistentes ?? []).length > 0
                      ? (visita.asistentes ?? []).map((a, i) => (
                          <span key={i} className="block">
                            {a.nombre}
                            <span className="text-muted-foreground">
                              {[a.cargo, a.entidad].filter(Boolean).length > 0 &&
                                ` · ${[a.cargo, a.entidad].filter(Boolean).join(', ')}`}
                            </span>
                          </span>
                        ))
                      : (visita.participantes ?? '—')}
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
                  {visita.actividades && (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-muted-foreground">Actividades realizadas</p>
                      <p className="mt-1 text-sm leading-relaxed whitespace-pre-line">{visita.actividades}</p>
                    </div>
                  )}
                  {(visita.verificaciones ?? []).length > 0 && (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-muted-foreground">Verificaciones realizadas</p>
                      <ul className="mt-1 list-disc pl-5 text-sm">
                        {(visita.verificaciones ?? []).map((v) => (
                          <li key={v}>{v}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {visita.solucionesVerificadas !== null && (
                    <Dato icono={ClipboardList} etiqueta="Muestreo">
                      {visita.solucionesVerificadas} verificadas
                      {visita.solucionesInstaladas !== null && ` de ${visita.solucionesInstaladas} instaladas`}
                    </Dato>
                  )}
                  {(visita.situacionEncontrada || visita.ordenPublico || visita.equiposUtilizados || visita.identificacionEtnica) && (
                    <div className="grid gap-2 text-sm sm:col-span-2">
                      <p className="text-xs text-muted-foreground">Caracterización</p>
                      {visita.situacionEncontrada && <p>Situación encontrada: {visita.situacionEncontrada}</p>}
                      {visita.ordenPublico && <p>Orden público: {visita.ordenPublico}</p>}
                      {visita.equiposUtilizados && <p>Equipos utilizados: {visita.equiposUtilizados}</p>}
                      {visita.identificacionEtnica && <p>Identificación étnica: {visita.identificacionEtnica}</p>}
                    </div>
                  )}
                  {visita.conclusion && (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-muted-foreground">Conclusiones</p>
                      <p className="mt-1 text-sm leading-relaxed">{visita.conclusion}</p>
                    </div>
                  )}
                  {visita.recomendaciones && (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-muted-foreground">Recomendaciones (acción de mejora)</p>
                      <p className="mt-1 text-sm leading-relaxed">{visita.recomendaciones}</p>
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
                visita={visita}
                observaciones={visita.observaciones}
                onCambio={(observaciones) => setVisita((v) => v && { ...v, observaciones })}
              />
              <EvidenciasRegistro
                visita={visita}
                evidencias={visita.evidencias}
                observaciones={visita.observaciones}
                onCambio={(evidencias) => setVisita((v) => v && { ...v, evidencias })}
              />
              <CompromisosRegistro
                visita={visita}
                fechaVisita={visita.fechaProgramada.slice(0, 10)}
                compromisos={visita.compromisos}
                observaciones={visita.observaciones}
                onCambio={(compromisos) => setVisita((v) => v && { ...v, compromisos })}
              />
            </>
          )}

          {!registrando && visita.observaciones.length > 0 && (
            <ObservacionesLista
              visitaId={visita.id}
              observaciones={visita.observaciones}
              compromisos={visita.compromisos}
              puedeGestionar={puedeGestionar}
              onCambio={(observaciones) => setVisita((v) => v && { ...v, observaciones })}
            />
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
            <CompromisosLista
              visitaId={visita.id}
              compromisos={visita.compromisos}
              observaciones={visita.observaciones}
              puedeGestionar={puedeGestionar}
              onCambio={(compromisos) => setVisita((v) => v && { ...v, compromisos })}
            />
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
              {visita.revisadaEn && (
                <Dato icono={CheckCheck} etiqueta="Revisada">
                  {fechaHoraCaptura(visita.revisadaEn)}
                </Dato>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
