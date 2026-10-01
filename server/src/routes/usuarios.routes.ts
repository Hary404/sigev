import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { autenticar, autorizar } from '../middlewares/auth.middleware.js';

export const usuariosRouter = Router();

// Todas las rutas de este archivo exigen sesión y rol de administrador.
usuariosRouter.use(autenticar, autorizar('ADMINISTRADOR'));

// GET /api/usuarios → lista de usuarios (nunca se envía el passwordHash)
usuariosRouter.get('/', async (_req, res) => {
  const usuarios = await prisma.usuario.findMany({
    select: { id: true, nombre: true, correo: true, rol: true, activo: true, creadoEn: true },
    orderBy: { nombre: 'asc' },
  });
  res.json(usuarios);
});