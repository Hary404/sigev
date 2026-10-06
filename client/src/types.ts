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
    { ruta: '/proyectos', texto: 'Proyectos' },
  ],
  TECNICO: [{ ruta: '/tecnico', texto: 'Mis visitas' }],
};