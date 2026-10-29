import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { env } from '../config/env.js';

// Adaptador que conecta Prisma con PostgreSQL.
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

// Instancia única de Prisma que usará toda la API.
// Las imágenes de las evidencias ("datos") no se traen en las consultas normales: pesan mucho.
// Solo se piden de forma explícita al descargar una foto.
export const prisma = new PrismaClient({ adapter, omit: { evidencia: { datos: true } } });