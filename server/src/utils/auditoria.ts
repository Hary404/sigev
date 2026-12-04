import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

// Acciones que quedan en la bitácora de auditoría.
export type AccionAuditoria =
  | 'LOGIN'
  | 'LOGIN_FALLIDO'
  | 'LOGIN_BLOQUEADO'
  | 'CUENTA_BLOQUEADA'
  | 'CAMBIO_PASSWORD'
  | 'USUARIO_CREADO'
  | 'USUARIO_EDITADO'
  | 'USUARIO_DESACTIVADO'
  | 'USUARIO_ACTIVADO'
  | 'USUARIO_DESBLOQUEADO'
  | 'USUARIO_ELIMINADO'
  | 'REAUTENTICACION_FALLIDA'
  | 'PASSWORD_RESTABLECIDA'
  | 'PROYECTO_CREADO'
  | 'PROYECTO_EDITADO'
  | 'PROYECTO_ELIMINADO'
  | 'VISITA_PROGRAMADA'
  | 'VISITA_REPROGRAMADA'
  | 'VISITA_FINALIZADA'
  | 'VISITA_REVISADA'
  | 'COMPROMISO_SEGUIMIENTO'
  | 'OBSERVACION_ESTADO';

interface Evento {
  accion: AccionAuditoria;
  usuarioId?: string | null;
  correo?: string | null;
  entidad?: string;
  entidadId?: string | null;
  detalle?: string | null;
}

// Guarda un evento. Nunca hace fallar la operación principal: si no se puede guardar, solo se avisa en consola.
export async function registrarAuditoria(req: Request, evento: Evento): Promise<void> {
  try {
    await prisma.auditoria.create({
      data: {
        accion: evento.accion,
        usuarioId: evento.usuarioId === undefined ? (req.usuario?.id ?? null) : evento.usuarioId,
        correo: evento.correo ?? null,
        entidad: evento.entidad ?? null,
        entidadId: evento.entidadId ?? null,
        detalle: evento.detalle?.slice(0, 500) ?? null,
        ip: req.ip ?? null,
      },
    });
  } catch (err) {
    console.error('No se pudo guardar el evento de auditoría:', err);
  }
}

// Middleware: deja el evento en la bitácora cuando la petición termina bien (código menor a 400).
export function auditar(accion: AccionAuditoria, entidad: string, detalle?: (req: Request) => string | undefined) {
  return (req: Request, res: Response, next: NextFunction) => {
    res.on('finish', () => {
      if (res.statusCode >= 400) return;
      const params = req.params as Record<string, string | undefined>;
      void registrarAuditoria(req, {
        accion,
        entidad,
        // Si la ruta crea algo nuevo, deja su id en res.locals.entidadId (no viene en la URL).
        entidadId: (res.locals.entidadId as string | undefined) ?? params.compId ?? params.obsId ?? params.id ?? null,
        detalle: detalle?.(req),
      });
    });
    next();
  };
}
