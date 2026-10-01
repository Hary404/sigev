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