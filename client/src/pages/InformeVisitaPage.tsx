import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FotoEvidencia } from '@/components/FotoEvidencia';
import { MensajeError } from '@/components/MensajeError';
import { obtenerConRespaldo } from '@/lib/conRespaldo';
import { estaVencido } from '@/lib/estados';
import { fechaHoraCaptura, fechaLarga, formatoFecha } from '@/lib/fechas';
import { fechaColombia, fechaLegalizacion } from '@/lib/festivos';
import {
  NOMBRE_CATEGORIA,
  NOMBRE_ESTADO_COMPROMISO,
  NOMBRE_ESTADO_GENERAL,
  NOMBRE_IMPORTANCIA,
  NOMBRE_TIPO_VISITA,
  type VisitaDetalle,
} from '@/types';

// ---------- Piezas de la tabla del formato ----------

const BORDE = 'border border-neutral-500';

// Franja gris con el título de cada sección del formato.
function Seccion({ children }: { children: ReactNode }) {
  return (
    <div className={`${BORDE} -mt-px bg-neutral-200 px-2 py-1 text-center text-[11px] font-bold tracking-wide uppercase`}>
      {children}
    </div>
  );
}

// Fila "etiqueta | valor".
function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className={`${BORDE} -mt-px grid grid-cols-[38%_1fr] break-inside-avoid`}>
      <div className="border-r border-neutral-500 px-2 py-1 font-semibold">{etiqueta}</div>
      <div className="px-2 py-1 whitespace-pre-line">{children}</div>
    </div>
  );
}

// Bloque de texto largo con su título encima.
function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className={`${BORDE} -mt-px px-2 py-1.5`}>
      <p className="font-semibold">{titulo}</p>
      <div className="mt-1 whitespace-pre-line">{children}</div>
    </div>
  );
}

const oNA = (valor: string | null | undefined) => (valor && valor.trim() ? valor : 'N/A');

// ---------- Página ----------

// Informe de comisión de una visita, con la estructura del formato IPSE-TH-F74 (versión 5).
// Se imprime o se guarda como PDF desde el navegador. Funciona también sin conexión.
export function InformeVisitaPage() {
  const { id } = useParams();
  const [visita, setVisita] = useState<VisitaDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    obtenerConRespaldo<VisitaDetalle>(`/visitas/${id}`, `visita:${id}`)
      .then((r) => setVisita(r.datos))
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar la visita'));
  }, [id]);

  // Nombre sugerido para el PDF al guardar.
  useEffect(() => {
    if (!visita) return;
    const anterior = document.title;
    document.title = `Informe ${visita.codigo}`;
    return () => {
      document.title = anterior;
    };
  }, [visita]);

  const barra = (
    <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-2 px-4 py-4 print:hidden">
      <Button variant="ghost" asChild>
        <Link to={`/visitas/${id}`}>
          <ArrowLeft /> Volver a la visita
        </Link>
      </Button>
      <Button size="lg" onClick={() => window.print()} disabled={!visita}>
        <Printer /> Imprimir o guardar PDF
      </Button>
    </div>
  );

  if (error || !visita) {
    return (
      <div className="min-h-svh bg-background">
        {barra}
        <div className="mx-auto max-w-[210mm] px-4">
          {error ? <MensajeError>{error}</MensajeError> : <p className="text-sm text-muted-foreground">Cargando informe…</p>}
        </div>
      </div>
    );
  }

  const { tecnico, coordinador, proyecto } = visita;
  const fechaInicial = fechaColombia(visita.horaInicio ?? visita.fechaProgramada);
  const fechaFinal = visita.horaFin ? fechaColombia(visita.horaFin) : fechaInicial;
  const dias = Math.round((Date.parse(fechaFinal) - Date.parse(fechaInicial)) / 86_400_000) + 1;
  const legalizacion = fechaLegalizacion(visita.horaFin);
  const { solucionesInstaladas: instaladas, solucionesVerificadas: verificadas } = visita;
  const terminada = visita.estado === 'REGISTRADA' || visita.estado === 'REVISADA';

  return (
    <div className="min-h-svh bg-neutral-300 pb-10 print:bg-white print:pb-0">
      {/* La hoja se imprime sin márgenes del navegador; los márgenes los pone el propio informe
          (así se ven igual aunque en la ventana de imprimir elijan "Ninguno", y no salen la fecha ni la URL). */}
      <style>{'@page { size: A4; margin: 0; }'}</style>
      {barra}

      {!terminada && (
        <p className="mx-auto mb-3 max-w-[210mm] px-4 text-sm font-medium text-amber-900 print:hidden">
          La visita aún no está finalizada: el informe puede estar incompleto.
        </p>
      )}

      <article className="mx-auto max-w-[210mm] bg-white p-[12mm] text-[12px] leading-snug text-neutral-900 shadow-lg print:max-w-none print:px-[15mm] print:py-0 print:shadow-none">
        {/* El encabezado y el pie vacíos de esta tabla se repiten en cada hoja impresa:
            dan el margen de arriba y de abajo en todas las páginas. */}
        <table className="w-full border-collapse">
          <thead className="hidden print:table-header-group">
            <tr>
              <td className="h-[15mm] p-0" />
            </tr>
          </thead>
          <tfoot className="hidden print:table-footer-group">
            <tr>
              <td className="h-[15mm] p-0" />
            </tr>
          </tfoot>
          <tbody>
            <tr>
              <td className="p-0 align-top">
        {/* Encabezado del formato (sin logo institucional) */}
        <header className={`${BORDE} grid grid-cols-[1fr_auto] text-center`}>
          <div className="flex items-center justify-center border-r border-neutral-500 p-2 text-sm font-bold uppercase">
            Informe de comisión de servicios o desplazamiento
          </div>
          <div className="grid text-[11px]">
            <span className="border-b border-neutral-500 px-3 py-1">Código: IPSE-TH-F74</span>
            <span className="border-b border-neutral-500 px-3 py-1">Versión: 5</span>
            <span className="px-3 py-1">Visita: {visita.codigo}</span>
          </div>
        </header>

        <div className="mt-3">
          <Seccion>Datos de la comisión o desplazamiento</Seccion>
          <Fila etiqueta="Nombre del funcionario o contratista">{tecnico.nombre}</Fila>
          <Fila etiqueta="No. identificación">{oNA(tecnico.identificacion)}</Fila>
          <Fila etiqueta="Cargo / número de contrato">{oNA(tecnico.cargo)}</Fila>
          <Fila etiqueta="Dependencia">{oNA(tecnico.dependencia)}</Fila>
          <Fila etiqueta="Lugar de comisión o desplazamiento">
            Municipio de {proyecto.municipio} – {proyecto.departamento}
            {'\n'}Proyecto {proyecto.codigo} · {proyecto.nombre}
          </Fila>
          <Fila etiqueta="Fecha inicial">{fechaLarga(fechaInicial)}</Fila>
          <Fila etiqueta="Fecha final">{fechaLarga(fechaFinal)}</Fila>
          <Fila etiqueta="Días de comisión o desplazamiento">{dias}</Fila>
          <Fila etiqueta="Fecha de legalización (3 días hábiles después de finalizada la comisión)">
            {legalizacion ? fechaLarga(legalizacion) : 'Se calcula al finalizar la visita'}
          </Fila>
        </div>

        <div className="mt-3">
          <Seccion>Caracterización</Seccion>
          <div className={`${BORDE} -mt-px grid grid-cols-2`}>
            <div className="border-r border-neutral-500 px-2 py-1">
              <p className="font-semibold">Equipos utilizados:</p>
              <p>{oNA(visita.equiposUtilizados)}</p>
            </div>
            <div className="px-2 py-1">
              <p className="font-semibold">Identificación étnica:</p>
              <p>{oNA(visita.identificacionEtnica)}</p>
            </div>
          </div>
          <Bloque titulo="Descripción de la situación encontrada:">
            {oNA(visita.situacionEncontrada)}
            {visita.estadoGeneral && `\nEstado general: ${NOMBRE_ESTADO_GENERAL[visita.estadoGeneral]}.`}
          </Bloque>
          <Bloque titulo="Orden público:">{oNA(visita.ordenPublico)}</Bloque>
          <Bloque titulo="Registro visual:">
            {visita.evidencias.length > 0
              ? `En el presente documento se anexa el registro fotográfico (${visita.evidencias.length} fotografía(s)).`
              : 'N/A'}
          </Bloque>
        </div>

        <div className="mt-3">
          <Seccion>Desarrollo de la comisión / desplazamiento</Seccion>
          <div className={`${BORDE} -mt-px px-2 py-1 font-semibold`}>Asistentes y personas entrevistadas:</div>
          <table className="-mt-px w-full border-collapse text-left">
            <thead>
              <tr className="bg-neutral-100">
                <th className={`${BORDE} px-2 py-1`}>Nombre</th>
                <th className={`${BORDE} px-2 py-1`}>Entidad / dependencia</th>
                <th className={`${BORDE} px-2 py-1`}>Cargo</th>
              </tr>
            </thead>
            <tbody>
              {(visita.asistentes ?? []).length > 0 ? (
                (visita.asistentes ?? []).map((a, i) => (
                  <tr key={i} className="break-inside-avoid">
                    <td className={`${BORDE} px-2 py-1`}>{a.nombre}</td>
                    <td className={`${BORDE} px-2 py-1`}>{a.entidad}</td>
                    <td className={`${BORDE} px-2 py-1`}>{a.cargo}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className={`${BORDE} px-2 py-1`}>
                    {visita.participantes ?? 'N/A'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <Bloque titulo="Objeto:">
            {visita.objetivo}
            {'\n'}Tipo de visita: {NOMBRE_TIPO_VISITA[visita.tipo]}.
          </Bloque>

          <Bloque titulo="Actividades realizadas:">
            <p>{oNA(visita.actividades)}</p>
            {(visita.verificaciones ?? []).length > 0 && (
              <>
                <p className="mt-2">Se verificaron aspectos como:</p>
                <ul className="mt-1 list-disc pl-6">
                  {(visita.verificaciones ?? []).map((v) => (
                    <li key={v}>{v}</li>
                  ))}
                </ul>
              </>
            )}
            {verificadas !== null && (
              <p className="mt-2">
                Muestreo: se verificaron {verificadas}
                {instaladas !== null &&
                  ` de ${instaladas} soluciones instaladas${instaladas > 0 ? ` (${Math.round((verificadas / instaladas) * 100)} %)` : ''}`}
                .
              </p>
            )}
            {visita.avanceObservado !== null && <p className="mt-2">Avance observado: {visita.avanceObservado} %.</p>}
            {visita.latitud !== null && visita.longitud !== null && (
              <p className="mt-2">
                Ubicación registrada: {visita.latitud.toFixed(5)}, {visita.longitud.toFixed(5)}.
              </p>
            )}
            {visita.observaciones.length > 0 && (
              <>
                <p className="mt-2">Observaciones registradas:</p>
                <ol className="mt-1 list-decimal pl-6">
                  {visita.observaciones.map((o) => (
                    <li key={o.id}>
                      {o.descripcion} ({NOMBRE_CATEGORIA[o.categoria]}, importancia {NOMBRE_IMPORTANCIA[o.importancia].toLowerCase()}).
                      {o.recomendacion && ` Recomendación: ${o.recomendacion}`}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </Bloque>

          {visita.evidencias.length > 0 && (
            <div className={`${BORDE} -mt-px px-2 py-2`}>
              <p className="font-semibold">Registro fotográfico:</p>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {visita.evidencias.map((e) => (
                  <figure key={e.id} className="grid break-inside-avoid content-start gap-1">
                    <FotoEvidencia visitaId={visita.id} evidencia={e} className="rounded-none" />
                    <figcaption className="text-center text-[11px]">
                      {e.descripcion ?? 'Sin descripción'} · {fechaHoraCaptura(e.fechaCaptura)}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 break-inside-avoid">
          <Seccion>Resultados de la comisión / desplazamiento</Seccion>
          <Bloque titulo="Conclusiones:">{oNA(visita.conclusion)}</Bloque>
          <Bloque titulo="Recomendaciones (acción de mejora):">
            <p>{oNA(visita.recomendaciones)}</p>
            {visita.compromisos.length > 0 && (
              <table className="mt-2 w-full border-collapse text-left">
                <thead>
                  <tr className="bg-neutral-100">
                    <th className={`${BORDE} px-2 py-1`}>Compromiso</th>
                    <th className={`${BORDE} px-2 py-1`}>Responsable</th>
                    <th className={`${BORDE} px-2 py-1`}>Fecha límite</th>
                    <th className={`${BORDE} px-2 py-1`}>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {visita.compromisos.map((c) => (
                    <tr key={c.id}>
                      <td className={`${BORDE} px-2 py-1`}>{c.accion}</td>
                      <td className={`${BORDE} px-2 py-1`}>{c.responsable}</td>
                      <td className={`${BORDE} px-2 py-1`}>{formatoFecha(c.fechaLimite)}</td>
                      <td className={`${BORDE} px-2 py-1`}>
                        {estaVencido(c) ? 'Vencido' : NOMBRE_ESTADO_COMPROMISO[c.estado]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Bloque>

          {/* Firmas */}
          <div className={`${BORDE} -mt-px grid grid-cols-2`}>
            <div className="border-r border-neutral-500 px-2 pt-12 pb-2 text-center">
              <div className="mx-auto w-4/5 border-t border-neutral-700 pt-1 font-semibold uppercase">{tecnico.nombre}</div>
              <p>{tecnico.cargo ?? 'Funcionario o contratista'}</p>
              <p className="text-[10px] text-neutral-600">Firma funcionario o contratista</p>
            </div>
            <div className="px-2 pt-12 pb-2 text-center">
              <div className="mx-auto w-4/5 border-t border-neutral-700 pt-1 font-semibold uppercase">
                {coordinador.nombre}
              </div>
              <p>{coordinador.cargo ?? 'Coordinador'}</p>
              <p className="text-[10px] text-neutral-600">
                Firma aprobación jefe inmediato o supervisor del contrato
                {visita.revisadaEn ? ` · Revisado en SIGEV el ${fechaHoraCaptura(visita.revisadaEn)}` : ' · Pendiente de revisión'}
              </p>
            </div>
          </div>
        </div>

        <footer className="mt-3 text-center text-[10px] text-neutral-500">
          Generado con SIGEV · Prototipo académico de práctica empresarial · Datos simulados
        </footer>
              </td>
            </tr>
          </tbody>
        </table>
      </article>
    </div>
  );
}
