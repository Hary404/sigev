import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { validar } from '../utils/validacion.js';

export function idempotente(entidad: string, tipoOperacion: 'CREAR' | 'ACTUALIZAR') {
  return async (req: Request, res: Response, next: NextFunction) => {
    const encabezado = req.get('X-Operacion-Id');
    if (!encabezado) {
      next(); // petición normal, sin cola de sincronización
      return;
    }
    const operacionId = validar(z.uuid(), encabezado);

    try {
      // Se anota primero: la llave primaria impide anotar dos veces el mismo UUID.
      await prisma.operacionSync.create({
        data: { operacionId, usuarioId: req.usuario!.id, entidad, tipoOperacion },
      });
    } catch (err) {
      // P2002 = Prisma encontró el UUID repetido → es un reenvío: se confirma sin repetir la operación.
      if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002') {
        res.status(200).json({ duplicada: true, operacionId });
        return;
      }
      throw err;
    }

    // Si la operación termina en error (400, 409…), se borra la anotación para que se pueda reintentar.
    res.on('finish', () => {
      if (res.statusCode >= 400) {
        prisma.operacionSync.delete({ where: { operacionId } }).catch(() => {});
      }
    });
    next();
  };
}