import { Router } from 'express';

export const healthRouter = Router();

// Ruta de verificación: confirma que la API está en funcionamiento.
healthRouter.get('/', (_req, res) => {
    res.json({
    estado: 'ok',
    servicio: 'sigev-api',
    fecha: new Date().toISOString(),
    });
});