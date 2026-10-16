import { esErrorDeConexion } from '@/lib/api';
import { guardarEnCache, leerDeCache } from '@/lib/almacen';
import { encolar, enviar, hayPendientes, sincronizar, type Operacion, type TipoOperacion } from '@/lib/cola';
import type {
  CategoriaObservacion,
  Compromiso,
  Evidencia,
  Importancia,
  Observacion,
  VisitaDetalle,
  VisitaResumen,
} from '@/types';

// Datos del formulario de ejecución (HU-08).
export type DatosRegistro = Pick<
  VisitaDetalle,
  | 'latitud'
  | 'longitud'
  | 'avanceObservado'
  | 'estadoGeneral'
  | 'conclusion'
  | 'asistentes'
  | 'actividades'
  | 'verificaciones'
  | 'equiposUtilizados'
  | 'identificacionEtnica'
  | 'situacionEncontrada'
  | 'ordenPublico'
  | 'recomendaciones'
  | 'solucionesInstaladas'
  | 'solucionesVerificadas'
>;

export interface NuevaObservacion {
  descripcion: string;
  categoria: CategoriaObservacion;
  importancia: Importancia;
  recomendacion: string | null;
}

export interface NuevoCompromiso {
  accion: string;
  responsable: string;
  fechaLimite: string;
  observacionId: string | null;
}

export interface NuevaEvidencia {
  archivo: Blob; // la foto ya comprimida
  descripcion: string | null;
  observacionId: string | null;
  fechaCaptura: string;
}

// Lo que el técnico puede hacer en campo, con o sin conexión.
export type Accion =
  | { tipo: 'INICIAR' }
  | { tipo: 'REGISTRO'; datos: DatosRegistro }
  | { tipo: 'FINALIZAR'; datos: DatosRegistro }
  | { tipo: 'OBSERVACION'; datos: NuevaObservacion }
  | { tipo: 'COMPROMISO'; datos: NuevoCompromiso }
  | { tipo: 'EVIDENCIA'; datos: NuevaEvidencia };

// A qué ruta de la API corresponde cada acción.
const RUTA: Record<TipoOperacion, { sufijo: string; metodo: 'POST' | 'PATCH' }> = {
  INICIAR: { sufijo: 'iniciar', metodo: 'POST' },
  REGISTRO: { sufijo: 'registro', metodo: 'PATCH' },
  FINALIZAR: { sufijo: 'finalizar', metodo: 'POST' },
  OBSERVACION: { sufijo: 'observaciones', metodo: 'POST' },
  COMPROMISO: { sufijo: 'compromisos', metodo: 'POST' },
  EVIDENCIA: { sufijo: 'evidencias', metodo: 'POST' },
};

// Los datos de la foto viajan en la dirección (la foto va sola en el cuerpo).
function parametrosEvidencia({ descripcion, observacionId, fechaCaptura }: NuevaEvidencia) {
  const params = new URLSearchParams({ fechaCaptura });
  if (descripcion) params.set('descripcion', descripcion);
  if (observacionId) params.set('observacionId', observacionId);
  return `?${params.toString()}`;
}

// Qué se envía: la hora del dispositivo viaja con "iniciar" y "finalizar" (pueden enviarse horas después).
function cuerpoDe(accion: Accion, ahora: string): unknown {
  switch (accion.tipo) {
    case 'INICIAR':
      return { horaInicio: ahora };
    case 'FINALIZAR':
      return { ...accion.datos, horaFin: ahora };
    case 'EVIDENCIA':
      return accion.datos.archivo;
    default:
      return accion.datos;
  }
}

// Cómo queda la visita en el dispositivo mientras la operación espera en la cola (HU-12, CA3).
function aplicarLocal(visita: VisitaDetalle, accion: Accion, idOperacion: string, ahora: string): VisitaDetalle {
  switch (accion.tipo) {
    case 'INICIAR':
      return { ...visita, estado: 'EN_CURSO', horaInicio: ahora };
    case 'REGISTRO':
      return { ...visita, ...accion.datos };
    case 'FINALIZAR':
      return { ...visita, ...accion.datos, estado: 'PENDIENTE_SINCRONIZACION', horaFin: ahora };
    case 'OBSERVACION': {
      const nueva: Observacion = { id: idOperacion, ...accion.datos, estado: 'ABIERTA', pendiente: true };
      return { ...visita, observaciones: [...visita.observaciones, nueva] };
    }
    case 'COMPROMISO': {
      const nuevo: Compromiso = { id: idOperacion, ...accion.datos, estado: 'PENDIENTE', pendiente: true };
      return { ...visita, compromisos: ordenarCompromisos([...visita.compromisos, nuevo]) };
    }
    case 'EVIDENCIA': {
      const { archivo, descripcion, observacionId, fechaCaptura } = accion.datos;
      const nueva: Evidencia = {
        id: idOperacion,
        observacionId,
        descripcion,
        tipoMime: archivo.type || 'image/jpeg',
        tamanoBytes: archivo.size,
        fechaCaptura,
        pendiente: true,
        archivoLocal: archivo,
      };
      return { ...visita, evidencias: [...visita.evidencias, nueva] };
    }
  }
}

// Cómo queda la visita cuando el servidor respondió (con conexión).
function combinarRespuesta(visita: VisitaDetalle, accion: Accion, respuesta: unknown): VisitaDetalle {
  switch (accion.tipo) {
    case 'OBSERVACION':
      return { ...visita, observaciones: [...visita.observaciones, respuesta as Observacion] };
    case 'COMPROMISO':
      return { ...visita, compromisos: ordenarCompromisos([...visita.compromisos, respuesta as Compromiso]) };
    case 'EVIDENCIA':
      return { ...visita, evidencias: [...visita.evidencias, respuesta as Evidencia] };
    default:
      return respuesta as VisitaDetalle; // iniciar, registro y finalizar devuelven la visita completa
  }
}

const ordenarCompromisos = (lista: Compromiso[]) => lista.sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite));

// Actualiza la copia del dispositivo: el detalle y el estado en la lista de "Mis visitas".
async function guardarCopia(visita: VisitaDetalle) {
  await guardarEnCache(`visita:${visita.id}`, visita);
  const claveLista = `misVisitas:${visita.tecnico.id}`;
  const lista = await leerDeCache<VisitaResumen[]>(claveLista);
  if (lista) {
    await guardarEnCache(
      claveLista,
      lista.datos.map((v) => (v.id === visita.id ? { ...v, estado: visita.estado } : v)),
    );
  }
}

// Registra una acción del técnico: si hay conexión la envía de una vez; si no, la deja en la cola
// y actualiza la copia del dispositivo para que el técnico vea el cambio (HU-12).
// Devuelve la visita como queda después de la acción.
export async function registrar(visita: VisitaDetalle, accion: Accion): Promise<VisitaDetalle> {
  const ahora = new Date().toISOString();
  const { sufijo, metodo } = RUTA[accion.tipo];
  const operacion: Operacion = {
    id: crypto.randomUUID(), // RN-11
    usuarioId: visita.tecnico.id,
    tipo: accion.tipo,
    visitaId: visita.id,
    visitaCodigo: visita.codigo,
    ruta: `/visitas/${visita.id}/${sufijo}${accion.tipo === 'EVIDENCIA' ? parametrosEvidencia(accion.datos) : ''}`,
    metodo,
    cuerpo: cuerpoDe(accion, ahora),
    creadaEn: ahora,
    estado: 'PENDIENTE',
    intentos: 0,
    error: null,
    sincronizadaEn: null,
  };

  // Si hay cosas en cola, esta va detrás de ellas para respetar el orden (no se envía directo).
  if (navigator.onLine && !(await hayPendientes())) {
    try {
      const nueva = combinarRespuesta(visita, accion, await enviar(operacion));
      await guardarCopia(nueva);
      return nueva;
    } catch (err) {
      if (!esErrorDeConexion(err)) throw err; // el servidor la rechazó: se muestra el error
    }
  }

  await encolar(operacion);
  const nueva = aplicarLocal(visita, accion, operacion.id, ahora);
  await guardarCopia(nueva);
  if (navigator.onLine) void sincronizar(); // había cola pero sí hay conexión: se envía ya
  return nueva;
}
