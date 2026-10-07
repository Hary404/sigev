import { hoyLocal } from '@/lib/fechas';
import type { Compromiso, EstadoCompromiso, EstadoGeneral, EstadoProyecto, EstadoVisita, Importancia } from '@/types';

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

export const TONO_ESTADO_GENERAL: Record<EstadoGeneral, Tono> = {
  SIN_NOVEDADES: 'verde',
  CON_NOVEDADES: 'ambar',
  CRITICO: 'rojo',
};

export const TONO_IMPORTANCIA: Record<Importancia, Tono> = {
  BAJA: 'gris',
  MEDIA: 'ambar',
  ALTA: 'rojo',
};

export const TONO_ESTADO_COMPROMISO: Record<EstadoCompromiso, Tono> = {
  PENDIENTE: 'azul',
  EN_PROGRESO: 'ambar',
  CUMPLIDO: 'verde',
};

// RN-07: un compromiso no cumplido cuya fecha límite ya pasó se considera vencido.
// No se guarda en la base de datos: se calcula cada vez que se consulta.
export const estaVencido = (c: Compromiso) => c.estado !== 'CUMPLIDO' && c.fechaLimite.slice(0, 10) < hoyLocal();
