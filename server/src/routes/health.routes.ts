import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const healthRouter = Router();

// GET /api/health/ping → responde sin tocar la base de datos.
// La usan Render (para saber si el servidor está vivo) y el "despertador" que evita que se duerma,
// sin gastar las horas gratuitas de la base de datos (Neon).
healthRouter.get('/ping', (_req, res) => {
    res.json({ estado: 'ok', fecha: new Date().toISOString() });
});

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