import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { autenticar, autorizar } from '../middlewares/auth.middleware.js';
import { validar } from '../utils/validacion.js';

// Bitácora de auditoría: solo la consulta el administrador.
export const auditoriaRouter = Router();
auditoriaRouter.use(autenticar, autorizar('ADMINISTRADOR'));

const filtroSchema = z.object({
  accion: z.string().trim().max(40).optional(),
  usuarioId: z.uuid().optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
});

// Medianoche de Colombia (UTC-5) de una fecha AAAA-MM-DD.
const inicioDelDia = (fecha: string) => new Date(`${fecha}T05:00:00Z`);

// GET /api/auditoria?accion=&usuarioId=&desde=&hasta= → los 300 eventos más recientes
auditoriaRouter.get('/', async (req, res) => {
  const f = validar(filtroSchema, req.query);
  const eventos = await prisma.auditoria.findMany({
    where: {
      ...(f.accion ? { accion: f.accion } : {}),
      ...(f.usuarioId ? { usuarioId: f.usuarioId } : {}),
      ...(f.desde || f.hasta
        ? {
            creadoEn: {
              ...(f.desde ? { gte: inicioDelDia(f.desde) } : {}),
              ...(f.hasta ? { lt: new Date(inicioDelDia(f.hasta).getTime() + 86_400_000) } : {}),
            },
          }
        : {}),
    },
    orderBy: { creadoEn: 'desc' },
    take: 300,
    include: { usuario: { select: { nombre: true, rol: true } } },
  });
  res.json(eventos);
});
