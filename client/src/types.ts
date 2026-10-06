export type Rol = 'ADMINISTRADOR' | 'COORDINADOR' | 'TECNICO';

export interface Usuario {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol;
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
  ],
  COORDINADOR: [
    { ruta: '/coordinador', texto: 'Panel' },
    { ruta: '/visitas', texto: 'Visitas' },
    { ruta: '/proyectos', texto: 'Proyectos' },
  ],
  TECNICO: [{ ruta: '/tecnico', texto: 'Mis visitas' }],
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