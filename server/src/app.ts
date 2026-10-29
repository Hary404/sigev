import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { healthRouter } from './routes/health.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { usuariosRouter } from './routes/usuarios.routes.js';
import { errorHandler, notFound } from './middlewares/error.middleware.js';
import { proyectosRouter } from './routes/proyectos.routes.js';
import { visitasRouter } from './routes/visitas.routes.js';
import { resumenRouter } from './routes/resumen.routes.js';
import { auditoriaRouter } from './routes/auditoria.routes.js';
import { territorioRouter } from './routes/territorio.routes.js';

export const app = express();

// En la nube (Render, y Vercel delante) la petición llega por proxies: así se conoce la IP real del usuario.
app.set('trust proxy', true);

// Middlewares globales
app.use(helmet());                                            // encabezados de seguridad
app.use(cors({ origin: env.CLIENT_URL, credentials: true })); // solo acepta peticiones del cliente
app.use(express.json({ limit: '1mb' }));                       // interpreta cuerpos JSON

// Rutas
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/usuarios', usuariosRouter);
app.use('/api/proyectos', proyectosRouter);
app.use('/api/visitas', visitasRouter);
app.use('/api/resumen', resumenRouter);
app.use('/api/auditoria', auditoriaRouter);
app.use('/api/territorio', territorioRouter);

// Manejo de rutas inexistentes y errores (siempre al final)
app.use(notFound);
app.use(errorHandler);