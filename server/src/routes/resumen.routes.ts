import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { autenticar, autorizar } from '../middlewares/auth.middleware.js';
import { hoyColombia } from './visitas.routes.js';

// Panel de resumen del coordinador.
export const resumenRouter = Router();
resumenRouter.use(autenticar, autorizar('COORDINADOR'));

// GET /api/resumen → indicadores y listas cortas para el panel
resumenRouter.get('/', async (_req, res) => {
  // Medianoche de hoy en Colombia, como la guarda la columna DATE.
  const hoy = new Date(`${hoyColombia()}T00:00:00Z`);
  const noCumplido = { estado: { not: 'CUMPLIDO' as const } };
  const proyectoYTecnico = {
    proyecto: { select: { codigo: true, nombre: true, municipio: true } },
    tecnico: { select: { nombre: true } },
  };

  // Todas las consultas se lanzan a la vez y se espera a que terminen (más rápido que una por una).
  const [porEstado, observacionesAbiertas, compromisosPendientes, compromisosVencidos, porRevisar, proximas, compromisosProximos] =
    await Promise.all([
      // Cuántas visitas hay en cada estado
      prisma.visita.groupBy({ by: ['estado'], _count: { _all: true } }),
      // Observaciones que todavía no se han cerrado
      prisma.observacion.count({ where: { estado: { not: 'CERRADA' } } }),
      // RN-07: pendientes = no cumplidos con fecha límite de hoy en adelante; vencidos = fecha ya pasada
      prisma.compromiso.count({ where: { ...noCumplido, fechaLimite: { gte: hoy } } }),
      prisma.compromiso.count({ where: { ...noCumplido, fechaLimite: { lt: hoy } } }),
      // Visitas registradas que esperan revisión, las más antiguas primero
      prisma.visita.findMany({
        where: { estado: 'REGISTRADA' },
        orderBy: { fechaProgramada: 'asc' },
        take: 5,
        include: proyectoYTecnico,
      }),
      // Próximas visitas (de hoy en adelante) que aún no se han registrado
      prisma.visita.findMany({
        where: { estado: { in: ['PROGRAMADA', 'EN_CURSO'] }, fechaProgramada: { gte: hoy } },
        orderBy: { fechaProgramada: 'asc' },
        take: 5,
        include: proyectoYTecnico,
      }),
      // Compromisos sin cumplir más cercanos a su fecha límite (los vencidos salen primero)
      prisma.compromiso.findMany({
        where: noCumplido,
        orderBy: { fechaLimite: 'asc' },
        take: 6,
        include: { visita: { select: { id: true, codigo: true, proyecto: { select: { codigo: true } } } } },
      }),
    ]);

  res.json({
    // [{ estado: 'REGISTRADA', _count: { _all: 2 } }, …] → { REGISTRADA: 2, … }
    visitasPorEstado: Object.fromEntries(porEstado.map((g) => [g.estado, g._count._all])),
    observacionesAbiertas,
    compromisosPendientes,
    compromisosVencidos,
    porRevisar,
    proximas,
    compromisosProximos,
  });
});