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

// Fecha AAAA-MM-DD en hora de Colombia.
const diaColombia = (fecha: Date) => new Date(fecha.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);

// GET /api/auditoria/resumen → indicadores de seguridad y actividad de los últimos 14 días
auditoriaRouter.get('/resumen', async (_req, res) => {
  const ahora = new Date();
  const hoy = inicioDelDia(diaColombia(ahora));
  const hace7 = new Date(hoy.getTime() - 6 * 86_400_000);
  const hace14 = new Date(hoy.getTime() - 13 * 86_400_000);

  const [eventosHoy, accesosHoy, fallidos7, bloqueadas, recientes] = await Promise.all([
    prisma.auditoria.count({ where: { creadoEn: { gte: hoy } } }),
    prisma.auditoria.count({ where: { accion: 'LOGIN', creadoEn: { gte: hoy } } }),
    prisma.auditoria.count({
      where: { accion: { in: ['LOGIN_FALLIDO', 'LOGIN_BLOQUEADO'] }, creadoEn: { gte: hace7 } },
    }),
    prisma.usuario.count({ where: { bloqueadoHasta: { gt: ahora } } }),
    prisma.auditoria.findMany({ where: { creadoEn: { gte: hace14 } }, select: { creadoEn: true, accion: true } }),
  ]);

  // Un registro por día (aunque no haya eventos), separando los intentos fallidos.
  const dias = Array.from({ length: 14 }, (_, i) => ({
    fecha: diaColombia(new Date(hace14.getTime() + i * 86_400_000 + 3_600_000)),
    eventos: 0,
    fallidos: 0,
  }));
  const porFecha = new Map(dias.map((d) => [d.fecha, d]));
  for (const e of recientes) {
    const dia = porFecha.get(diaColombia(e.creadoEn));
    if (!dia) continue;
    dia.eventos++;
    if (e.accion === 'LOGIN_FALLIDO' || e.accion === 'LOGIN_BLOQUEADO') dia.fallidos++;
  }

  res.json({ eventosHoy, accesosHoy, fallidos7, bloqueadas, dias });
});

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
