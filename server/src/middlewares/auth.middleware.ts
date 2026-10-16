import type { Request, Response, NextFunction } from 'express';
import type { Rol } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { verificarToken } from '../utils/jwt.js';
import { HttpError } from './error.middleware.js';

// Verifica que la petición traiga un token válido de un usuario activo.
export async function autenticar(req: Request, _res: Response, next: NextFunction) {
  const encabezado = req.headers.authorization;

  if (!encabezado?.startsWith('Bearer ')) {
    throw new HttpError(401, 'Debe iniciar sesión');
  }

  let datos;
  try {
    datos = await verificarToken(encabezado.slice('Bearer '.length));
  } catch {
    throw new HttpError(401, 'La sesión no es válida o ha expirado');
  }

  // Se consulta el usuario para rechazar cuentas desactivadas y usar el rol actual.
  const usuario = await prisma.usuario.findUnique({
    where: { id: datos.id },
    select: { id: true, rol: true, activo: true, debeCambiarPassword: true },
  });

  if (!usuario || !usuario.activo) {
    throw new HttpError(401, 'La cuenta no está activa');
  }

  // Con contraseña temporal solo se permite cambiarla (rutas /api/auth).
  if (usuario.debeCambiarPassword && !req.originalUrl.startsWith('/api/auth/')) {
    throw new HttpError(403, 'Debes cambiar tu contraseña temporal antes de continuar');
  }

  req.usuario = { id: usuario.id, rol: usuario.rol };
  next();
}

// Permite el acceso solo a los roles indicados (Tabla 3 del informe).
export function autorizar(...rolesPermitidos: Rol[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.usuario) {
      throw new HttpError(401, 'Debe iniciar sesión');
    }
    if (!rolesPermitidos.includes(req.usuario.rol)) {
      throw new HttpError(403, 'No tiene permisos para realizar esta acción');
    }
    next();
  };
}