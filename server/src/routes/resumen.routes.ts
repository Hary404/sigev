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
  // Lunes y domingo de la semana actual (para "Esta semana").
  const diaSemana = (hoy.getUTCDay() + 6) % 7; // 0 = lunes
  const lunes = new Date(hoy.getTime() - diaSemana * 86_400_000);
  const domingo = new Date(lunes.getTime() + 6 * 86_400_000);

  const [
    porEstado,
    observacionesAbiertas,
    compromisosPendientes,
    compromisosVencidos,
    porRevisar,
    proximas,
    compromisosProximos,
    deHoy,
    semana,
    vencidos,
    observaciones,
    atrasadas,
  ] = await Promise.all([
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
        take: 10,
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
      // Agenda de hoy
      prisma.visita.findMany({
        where: { fechaProgramada: hoy },
        orderBy: [{ horaInicio: { sort: 'asc', nulls: 'last' } }, { codigo: 'asc' }],
        include: proyectoYTecnico,
      }),
      // Visitas de lunes a domingo de esta semana
      prisma.visita.findMany({
        where: { fechaProgramada: { gte: lunes, lte: domingo } },
        select: { id: true, codigo: true, estado: true, fechaProgramada: true },
      }),
      // Compromisos vencidos con su visita
      prisma.compromiso.findMany({
        where: { ...noCumplido, fechaLimite: { lt: hoy } },
        orderBy: { fechaLimite: 'asc' },
        take: 10,
        include: { visita: { select: { id: true, codigo: true, proyecto: { select: { codigo: true, municipio: true } } } } },
      }),
      // Observaciones abiertas (se ordenan por importancia más abajo)
      prisma.observacion.findMany({
        where: { estado: { not: 'CERRADA' } },
        orderBy: { creadoEn: 'desc' },
        take: 50,
        include: { visita: { select: { id: true, codigo: true, proyecto: { select: { codigo: true, municipio: true } } } } },
      }),
      // Programadas cuya fecha ya pasó y nunca se iniciaron
      prisma.visita.findMany({
        where: { estado: 'PROGRAMADA', fechaProgramada: { lt: hoy } },
        orderBy: { fechaProgramada: 'asc' },
        take: 10,
        include: proyectoYTecnico,
      }),
    ]);

  const peso = { ALTA: 0, MEDIA: 1, BAJA: 2 } as const;
  const observacionesPrioritarias = observaciones
    .sort((a, b) => peso[a.importancia] - peso[b.importancia])
    .slice(0, 8);

  res.json({
    // [{ estado: 'REGISTRADA', _count: { _all: 2 } }, …] → { REGISTRADA: 2, … }
    visitasPorEstado: Object.fromEntries(porEstado.map((g) => [g.estado, g._count._all])),
    observacionesAbiertas,
    compromisosPendientes,
    compromisosVencidos,
    porRevisar,
    proximas,
    compromisosProximos,
    hoy: deHoy,
    semana: { lunes: lunes.toISOString().slice(0, 10), visitas: semana },
    vencidos,
    observacionesPrioritarias,
    atrasadas,
  });
});
// GET /api/resumen/detalle/:tipo → la lista completa detrás de cada tarjeta del panel
//   observaciones · compromisos-pendientes · compromisos-vencidos
resumenRouter.get('/detalle/:tipo', async (req, res) => {
  const hoy = new Date(`${hoyColombia()}T00:00:00Z`);
  const visita = {
    select: {
      id: true,
      codigo: true,
      fechaProgramada: true,
      proyecto: { select: { codigo: true, municipio: true, departamento: true } },
      tecnico: { select: { nombre: true } },
    },
  };

  switch (req.params.tipo) {
    case 'observaciones': {
      const lista = await prisma.observacion.findMany({
        where: { estado: { not: 'CERRADA' } },
        include: { visita },
        orderBy: { creadoEn: 'desc' },
        take: 200,
      });
      // Primero las de importancia alta
      const peso = { ALTA: 0, MEDIA: 1, BAJA: 2 } as const;
      lista.sort((a, b) => peso[a.importancia] - peso[b.importancia]);
      res.json(lista);
      return;
    }
    case 'compromisos-pendientes':
    case 'compromisos-vencidos': {
      const vencidos = req.params.tipo === 'compromisos-vencidos';
      const lista = await prisma.compromiso.findMany({
        where: { estado: { not: 'CUMPLIDO' }, fechaLimite: vencidos ? { lt: hoy } : { gte: hoy } },
        include: { visita },
        orderBy: { fechaLimite: 'asc' },
        take: 200,
      });
      res.json(lista);
      return;
    }
    default:
      res.status(404).json({ error: 'Lista no encontrada' });
  }
});
