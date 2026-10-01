import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const healthRouter = Router();

// Ruta de verificación: confirma que la API y la base de datos funcionan.
healthRouter.get('/', async (_req, res) => {
    let baseDeDatos: 'ok' | 'error' = 'ok';

    try {
        await prisma.$queryRaw`SELECT 1`;
    } catch {
        baseDeDatos = 'error';
    }

    res.status(baseDeDatos === 'ok' ? 200 : 503).json({
        estado: baseDeDatos === 'ok' ? 'ok' : 'degradado',
        servicio: 'sigev-api',
        baseDeDatos,
        fecha: new Date().toISOString(),
    });
});