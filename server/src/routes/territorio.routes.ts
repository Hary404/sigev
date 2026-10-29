import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { autenticar } from '../middlewares/auth.middleware.js';
import { validar } from '../utils/validacion.js';

// API de territorio: departamentos, municipios y centros poblados según la DIVIPOLA del DANE.
// Los datos viven en la base de SIGEV (se cargan con "npm run divipola"), así funcionan sin internet.
export const territorioRouter = Router();
territorioRouter.use(autenticar);

// GET /api/territorio/estado → si la DIVIPOLA ya está cargada
territorioRouter.get('/estado', async (_req, res) => {
  const [departamentos, municipios, centrosPoblados] = await Promise.all([
    prisma.departamento.count(),
    prisma.municipio.count(),
    prisma.centroPoblado.count(),
  ]);
  res.json({ cargada: municipios > 0, departamentos, municipios, centrosPoblados });
});

// GET /api/territorio/departamentos
territorioRouter.get('/departamentos', async (_req, res) => {
  const lista = await prisma.departamento.findMany({ orderBy: { nombre: 'asc' } });
  res.json(lista);
});

// GET /api/territorio/municipios?departamento=27
territorioRouter.get('/municipios', async (req, res) => {
  const { departamento } = validar(z.object({ departamento: z.string().regex(/^\d{2}$/) }), req.query);
  const lista = await prisma.municipio.findMany({
    where: { departamentoCodigo: departamento },
    orderBy: { nombre: 'asc' },
    select: { codigo: true, nombre: true, latitud: true, longitud: true },
  });
  res.json(lista);
});

// GET /api/territorio/centros-poblados?municipio=27075
territorioRouter.get('/centros-poblados', async (req, res) => {
  const { municipio } = validar(z.object({ municipio: z.string().regex(/^\d{5}$/) }), req.query);
  const lista = await prisma.centroPoblado.findMany({
    where: { municipioCodigo: municipio },
    orderBy: [{ codigo: 'asc' }],
    select: { codigo: true, nombre: true, tipo: true, latitud: true, longitud: true },
  });
  res.json(lista);
});
