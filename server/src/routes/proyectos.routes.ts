import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { autenticar, autorizar } from '../middlewares/auth.middleware.js';
import { HttpError } from '../middlewares/error.middleware.js';
import { auditar } from '../utils/auditoria.js';
import { validar } from '../utils/validacion.js';

export const proyectosRouter = Router();

// Todas las rutas exigen sesión. Crear y editar es solo del coordinador (Tabla 3).
proyectosRouter.use(autenticar);

const estadoSchema = z.enum(['PLANIFICADO', 'EN_EJECUCION', 'SUSPENDIDO', 'FINALIZADO']);

// Campos comunes de un proyecto.
const baseSchema = z.object({
  codigo: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,20}$/, 'Use solo letras, números y guiones (de 3 a 20 caracteres)'),
  nombre: z.string().trim().min(3).max(150),
  descripcion: z.string().trim().max(1000).nullable().optional(),
  departamento: z.string().trim().min(2).max(60),
  municipio: z.string().trim().min(2).max(60),
  centroPoblado: z.string().trim().max(120).nullable().optional(),
  codigoDivipola: z.string().regex(/^\d{5}(\d{3})?$/, 'Código DIVIPOLA inválido').nullable().optional(),
  latitud: z.number().min(-90).max(90).nullable().optional(),
  longitud: z.number().min(-180).max(180).nullable().optional(),
  estado: estadoSchema,
});

// Al crear, el estado es opcional y por defecto "en ejecución".
const crearSchema = baseSchema.extend({ estado: estadoSchema.default('EN_EJECUCION') });

// Al editar, todos los campos son opcionales, pero debe venir al menos uno.
const editarSchema = baseSchema
  .partial()
  .refine((datos) => Object.keys(datos).length > 0, 'Debe enviar al menos un campo para modificar');

// Filtros de búsqueda (HU-04).
const filtroSchema = z.object({
  q: z.string().trim().max(60).optional(),
  estado: estadoSchema.optional(),
});

// GET /api/proyectos?q=texto&estado=EN_EJECUCION → lista con búsqueda (HU-04)
proyectosRouter.get('/', async (req, res) => {
  const { q, estado } = validar(filtroSchema, req.query);
  const esTecnico = req.usuario!.rol === 'TECNICO';
  const contiene = (texto: string) => ({ contains: texto, mode: 'insensitive' as const });

  const proyectos = await prisma.proyecto.findMany({
    where: {
      ...(estado ? { estado } : {}),
      ...(q
        ? {
            OR: [
              { codigo: contiene(q) },
              { nombre: contiene(q) },
              { municipio: contiene(q) },
              { departamento: contiene(q) },
            ],
          }
        : {}),
      // El técnico solo ve los proyectos donde tiene visitas asignadas.
      ...(esTecnico ? { visitas: { some: { tecnicoId: req.usuario!.id } } } : {}),
    },
    orderBy: { codigo: 'asc' },
    include: { _count: { select: { visitas: true } } },
  });

  res.json(proyectos);
});

// GET /api/proyectos/:id → detalle del proyecto con su historial de visitas
proyectosRouter.get('/:id', async (req, res) => {
  const id = validar(z.uuid(), req.params.id);
  const esTecnico = req.usuario!.rol === 'TECNICO';

  const proyecto = await prisma.proyecto.findFirst({
    where: {
      id,
      ...(esTecnico ? { visitas: { some: { tecnicoId: req.usuario!.id } } } : {}),
    },
    include: {
      visitas: {
        where: esTecnico ? { tecnicoId: req.usuario!.id } : {},
        orderBy: { fechaProgramada: 'desc' },
        select: {
          id: true,
          codigo: true,
          tipo: true,
          fechaProgramada: true,
          estado: true,
          tecnico: { select: { id: true, nombre: true } },
          _count: { select: { observaciones: true, compromisos: true } },
        },
      },
    },
  });

  if (!proyecto) {
    throw new HttpError(404, 'Proyecto no encontrado');
  }
  res.json(proyecto);
});

// POST /api/proyectos → crear proyecto (HU-03, CA1 y CA2)
proyectosRouter.post('/', autorizar('COORDINADOR'), auditar('PROYECTO_CREADO', 'Proyecto', (r) => `${r.body?.codigo ?? ''} · ${r.body?.nombre ?? ''}`), async (req, res) => {
  const datos = validar(crearSchema, req.body);

  const repetido = await prisma.proyecto.findUnique({ where: { codigo: datos.codigo } });
  if (repetido) {
    throw new HttpError(409, `El código ${datos.codigo} ya está en uso`);
  }

  const proyecto = await prisma.proyecto.create({ data: datos });
  res.status(201).json(proyecto);
});

// PATCH /api/proyectos/:id → editar proyecto (HU-03, CA3)
proyectosRouter.patch('/:id', autorizar('COORDINADOR'), auditar('PROYECTO_EDITADO', 'Proyecto', (r) => `Campos: ${Object.keys(r.body ?? {}).join(', ')}`), async (req, res) => {
  const id = validar(z.uuid(), req.params.id);
  const datos = validar(editarSchema, req.body);

  const actual = await prisma.proyecto.findUnique({ where: { id } });
  if (!actual) {
    throw new HttpError(404, 'Proyecto no encontrado');
  }

  if (datos.codigo && datos.codigo !== actual.codigo) {
    const repetido = await prisma.proyecto.findUnique({ where: { codigo: datos.codigo } });
    if (repetido) {
      throw new HttpError(409, `El código ${datos.codigo} ya está en uso`);
    }
  }

  // Las visitas conservan su vínculo porque se relacionan por id, no por código (HU-03, CA3).
  const proyecto = await prisma.proyecto.update({ where: { id }, data: datos });
  res.json(proyecto);
});

// DELETE /api/proyectos/:id → eliminar un proyecto.
// Solo se permite si no tiene visitas: así nunca se pierde el historial de campo.
// Un proyecto con visitas se cierra cambiando su estado a "Finalizado" o "Suspendido".
proyectosRouter.delete('/:id', autorizar('COORDINADOR'), auditar('PROYECTO_ELIMINADO', 'Proyecto'), async (req, res) => {
  const id = validar(z.uuid(), req.params.id);

  const proyecto = await prisma.proyecto.findUnique({ where: { id }, include: { _count: { select: { visitas: true } } } });
  if (!proyecto) {
    throw new HttpError(404, 'Proyecto no encontrado');
  }
  if (proyecto._count.visitas > 0) {
    throw new HttpError(
      409,
      `${proyecto.codigo} tiene ${proyecto._count.visitas} visita(s) registrada(s) y no se puede eliminar sin perder su historial. Cambie su estado a "Finalizado" o "Suspendido".`,
    );
  }

  await prisma.proyecto.delete({ where: { id } });
  res.status(204).end();
});
