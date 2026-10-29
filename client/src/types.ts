export type Rol = 'ADMINISTRADOR' | 'COORDINADOR' | 'TECNICO';

export interface Usuario {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol;
  debeCambiarPassword?: boolean; // tiene una contraseña temporal asignada por el administrador
}

// Página inicial de cada rol después de iniciar sesión.
export const RUTA_INICIO: Record<Rol, string> = {
  ADMINISTRADOR: '/admin',
  COORDINADOR: '/coordinador',
  TECNICO: '/tecnico',
};

export const NOMBRE_ROL: Record<Rol, string> = {
  ADMINISTRADOR: 'Administrador',
  COORDINADOR: 'Coordinador',
  TECNICO: 'Técnico de campo',
};

export type EstadoProyecto = 'PLANIFICADO' | 'EN_EJECUCION' | 'SUSPENDIDO' | 'FINALIZADO';

export const NOMBRE_ESTADO_PROYECTO: Record<EstadoProyecto, string> = {
  PLANIFICADO: 'Planificado',
  EN_EJECUCION: 'En ejecución',
  SUSPENDIDO: 'Suspendido',
  FINALIZADO: 'Finalizado',
};

export interface Proyecto {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  departamento: string;
  municipio: string;
  centroPoblado?: string | null; // corregimiento, inspección o caserío (vacío = cabecera)
  codigoDivipola?: string | null;
  latitud: number | null;
  longitud: number | null;
  estado: EstadoProyecto;
  creadoEn: string;
  _count?: { visitas: number };
}

// Menú de navegación de cada rol.
export const MENU: Record<Rol, { ruta: string; texto: string }[]> = {
  ADMINISTRADOR: [
    { ruta: '/admin', texto: 'Usuarios' },
    { ruta: '/proyectos', texto: 'Proyectos' },
    { ruta: '/auditoria', texto: 'Auditoría' },
  ],
  COORDINADOR: [
    { ruta: '/coordinador', texto: 'Panel' },
    { ruta: '/visitas', texto: 'Visitas' },
    { ruta: '/proyectos', texto: 'Proyectos' },
  ],
  TECNICO: [
    { ruta: '/tecnico', texto: 'Mis visitas' },
    { ruta: '/sincronizacion', texto: 'Sincronización' },
  ],
};

export type TipoVisita = 'SEGUIMIENTO_OBRA' | 'MANTENIMIENTO' | 'VERIFICACION_TECNICA' | 'CIERRE';

export const NOMBRE_TIPO_VISITA: Record<TipoVisita, string> = {
  SEGUIMIENTO_OBRA: 'Seguimiento de obra',
  MANTENIMIENTO: 'Mantenimiento',
  VERIFICACION_TECNICA: 'Verificación técnica',
  CIERRE: 'Cierre',
};

export type EstadoVisita = 'PROGRAMADA' | 'EN_CURSO' | 'PENDIENTE_SINCRONIZACION' | 'REGISTRADA' | 'REVISADA';

export const NOMBRE_ESTADO_VISITA: Record<EstadoVisita, string> = {
  PROGRAMADA: 'Programada',
  EN_CURSO: 'En curso',
  PENDIENTE_SINCRONIZACION: 'Pendiente de sincronización',
  REGISTRADA: 'Registrada',
  REVISADA: 'Revisada',
};

export interface VisitaResumen {
  id: string;
  codigo: string;
  tipo: TipoVisita;
  estado: EstadoVisita;
  fechaProgramada: string;
  objetivo: string;
  instrucciones: string | null;
  proyecto: { id: string; codigo: string; nombre: string; municipio: string; departamento: string };
  tecnico: { id: string; nombre: string };
}

export interface TecnicoOpcion {
  id: string;
  nombre: string;
  visitasPendientes: number;
}
// ---------- Detalle de una visita (HU-07) ----------

export type EstadoGeneral = 'SIN_NOVEDADES' | 'CON_NOVEDADES' | 'CRITICO';

export const NOMBRE_ESTADO_GENERAL: Record<EstadoGeneral, string> = {
  SIN_NOVEDADES: 'Sin novedades',
  CON_NOVEDADES: 'Con novedades',
  CRITICO: 'Crítico',
};

export type CategoriaObservacion = 'EQUIPOS' | 'SEGURIDAD' | 'INFRAESTRUCTURA' | 'AMBIENTAL' | 'SOCIAL' | 'OTRA';

export const NOMBRE_CATEGORIA: Record<CategoriaObservacion, string> = {
  EQUIPOS: 'Equipos',
  SEGURIDAD: 'Seguridad',
  INFRAESTRUCTURA: 'Infraestructura',
  AMBIENTAL: 'Ambiental',
  SOCIAL: 'Social',
  OTRA: 'Otra',
};

export type Importancia = 'BAJA' | 'MEDIA' | 'ALTA';

export const NOMBRE_IMPORTANCIA: Record<Importancia, string> = {
  BAJA: 'Importancia baja',
  MEDIA: 'Importancia media',
  ALTA: 'Importancia alta',
};

export type EstadoObservacion = 'ABIERTA' | 'EN_SEGUIMIENTO' | 'CERRADA';

export const NOMBRE_ESTADO_OBSERVACION: Record<EstadoObservacion, string> = {
  ABIERTA: 'Abierta',
  EN_SEGUIMIENTO: 'En seguimiento',
  CERRADA: 'Cerrada',
};

export type EstadoCompromiso = 'PENDIENTE' | 'EN_PROGRESO' | 'CUMPLIDO';

export const NOMBRE_ESTADO_COMPROMISO: Record<EstadoCompromiso, string> = {
  PENDIENTE: 'Pendiente',
  EN_PROGRESO: 'En progreso',
  CUMPLIDO: 'Cumplido',
};

export interface Observacion {
  id: string;
  descripcion: string;
  categoria: CategoriaObservacion;
  importancia: Importancia;
  recomendacion: string | null;
  estado: EstadoObservacion;
  pendiente?: boolean; // registrada sin conexión y aún no enviada al servidor
}

// Nota de seguimiento del coordinador sobre un compromiso (HU-16).
export interface Seguimiento {
  id: string;
  estadoAnterior: EstadoCompromiso;
  estadoNuevo: EstadoCompromiso;
  nota: string;
  fecha: string;
  usuario: { nombre: string };
}

export interface Compromiso {
  id: string;
  observacionId: string | null;
  accion: string;
  responsable: string;
  fechaLimite: string;
  estado: EstadoCompromiso;
  seguimientos?: Seguimiento[]; // llega en el detalle de la visita
  pendiente?: boolean; // registrado sin conexión y aún no enviado al servidor
}

export interface Evidencia {
  id: string;
  observacionId: string | null;
  descripcion: string | null;
  tipoMime: string;
  tamanoBytes: number;
  fechaCaptura: string;
  pendiente?: boolean; // tomada sin conexión y aún no enviada al servidor
  archivoLocal?: Blob; // la foto guardada en el dispositivo mientras se envía
}

// Lo que devuelve GET /api/visitas/:id
// ---------- Informe de comisión (formato IPSE-TH-F74) ----------

// Una persona que acompañó la visita (tabla de asistentes del informe).
export interface Asistente {
  nombre: string;
  cargo: string;
  entidad: string;
}

// Verificaciones que se repiten en los informes de visita técnica a soluciones energéticas.
export const VERIFICACIONES = [
  'Materiales según especificaciones técnicas del contrato',
  'Cantidades de obra contratadas frente a ejecutadas',
  'Distribución interna de salidas y tomacorrientes',
  'Sistema de puesta a tierra',
  'Dados y mástiles de paneles (orientación según la trayectoria del sol)',
  'Gabinetes: controladores, inversores, medida y baterías',
  'Medición de voltajes de paneles, baterías y tomacorrientes',
  'Manuales de buen uso entregados a los usuarios',
] as const;

// Sugerencias para el campo "Identificación étnica" (se puede escribir otra).
export const IDENTIFICACIONES_ETNICAS = ['N/A', 'Indígena', 'Afrodescendiente', 'Raizal', 'Palenquero', 'Rrom', 'Campesina'];

export interface VisitaDetalle extends Omit<VisitaResumen, 'proyecto' | 'tecnico'> {
  antecedentes?: Antecedentes; // pendientes de visitas anteriores al mismo proyecto (solo en GET /visitas/:id)
  proyecto: VisitaResumen['proyecto'] & { latitud: number | null; longitud: number | null };
  tecnico: {
    id: string;
    nombre: string;
    identificacion: string | null;
    cargo: string | null;
    dependencia: string | null;
  };
  coordinador: { id: string; nombre: string; cargo: string | null };
  horaInicio: string | null;
  horaFin: string | null;
  latitud: number | null;
  longitud: number | null;
  participantes: string | null;
  avanceObservado: number | null;
  estadoGeneral: EstadoGeneral | null;
  conclusion: string | null;
  asistentes: Asistente[];
  actividades: string | null;
  verificaciones: string[];
  equiposUtilizados: string | null;
  identificacionEtnica: string | null;
  situacionEncontrada: string | null;
  ordenPublico: string | null;
  recomendaciones: string | null;
  solucionesInstaladas: number | null;
  solucionesVerificadas: number | null;
  revisadaEn: string | null;
  observaciones: Observacion[];
  compromisos: Compromiso[];
  evidencias: Evidencia[];
}


// Historial de un proyecto
export interface ProyectoDetalle extends Proyecto {
  visitas: {
    id: string;
    codigo: string;
    tipo: TipoVisita;
    fechaProgramada: string;
    estado: EstadoVisita;
    tecnico: { id: string; nombre: string };
    _count: { observaciones: number; compromisos: number };
  }[];
}

// Panel de resumen del coordinador

// Visita en las listas cortas del panel
export interface VisitaPanel {
  id: string;
  codigo: string;
  tipo: TipoVisita;
  estado: EstadoVisita;
  fechaProgramada: string;
  proyecto: { codigo: string; nombre: string; municipio: string };
  tecnico: { nombre: string };
}

// Lo que devuelve GET /api/resumen
export interface Resumen {
  visitasPorEstado: Partial<Record<EstadoVisita, number>>;
  observacionesAbiertas: number;
  compromisosPendientes: number;
  compromisosVencidos: number;
  porRevisar: VisitaPanel[];
  proximas: VisitaPanel[];
  compromisosProximos: (Compromiso & { visita: { id: string; codigo: string; proyecto: { codigo: string } } })[];
  // Panel "centro de mando"
  hoy: (VisitaPanel & { horaInicio: string | null; horaFin: string | null })[];
  semana: { lunes: string; visitas: { id: string; codigo: string; estado: EstadoVisita; fechaProgramada: string }[] };
  vencidos: (Compromiso & { visita: VisitaRef })[];
  observacionesPrioritarias: (Observacion & { creadoEn: string; visita: VisitaRef })[];
  atrasadas: VisitaPanel[];
}

// Referencia corta a una visita dentro de las listas del panel.
export interface VisitaRef {
  id: string;
  codigo: string;
  proyecto: { codigo: string; municipio: string };
}
// División político-administrativa (DIVIPOLA del DANE) que sirve GET /api/territorio/…
export interface LugarDivipola {
  codigo: string;
  nombre: string;
  tipo?: string | null;
  latitud?: number | null;
  longitud?: number | null;
}

// Lo que quedó pendiente en visitas anteriores al mismo proyecto.
export interface RefVisita {
  id: string;
  codigo: string;
  fechaProgramada: string;
}
export interface Antecedentes {
  ultimaVisita:
    | (RefVisita & {
        tecnico: string;
        estadoGeneral: EstadoGeneral | null;
        conclusion: string | null;
        recomendaciones: string | null;
      })
    | null;
  observaciones: (Observacion & { visita: RefVisita })[];
  compromisos: (Compromiso & { visita: RefVisita })[];
}

// Cambios que hizo el coordinador en las visitas del técnico (GET /visitas/novedades).
export interface Novedad {
  id: string;
  tipo: 'ASIGNADA' | 'REPROGRAMADA' | 'REVISADA';
  fecha: string;
  quien: string | null;
  visita: RefVisita & { municipio: string };
}
