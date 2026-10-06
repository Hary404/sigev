import type { EstadoProyecto, EstadoVisita } from '@/types';

// Familias de color para las pastillas de estado (ver components/EstadoBadge.tsx).
export type Tono = 'azul' | 'ambar' | 'violeta' | 'teal' | 'verde' | 'gris' | 'rojo';

// Cada estado de visita tiene siempre el mismo color en toda la aplicación.
export const TONO_ESTADO_VISITA: Record<EstadoVisita, Tono> = {
  PROGRAMADA: 'azul',
  EN_CURSO: 'ambar',
  PENDIENTE_SINCRONIZACION: 'violeta',
  REGISTRADA: 'teal',
  REVISADA: 'verde',
};

export const TONO_ESTADO_PROYECTO: Record<EstadoProyecto, Tono> = {
  PLANIFICADO: 'azul',
  EN_EJECUCION: 'teal',
  SUSPENDIDO: 'ambar',
  FINALIZADO: 'gris',
};
