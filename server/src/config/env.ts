import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

// Esquema de las variables de entorno que necesita la API.
const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    CLIENT_URL: z.url().default('http://localhost:5173'),
    DATABASE_URL: z.string().startsWith('postgresql://'),
      JWT_SECRET: z.string().min(32, 'Debe tener al menos 32 caracteres'),
  JWT_EXPIRES_IN: z.string().default('8h'),
});

const parsed = envSchema.safeParse(process.env);

// Si falta una variable o tiene un formato inválido, el servidor no arranca.
if (!parsed.success) {
    console.error('Variables de entorno inválidas:');
    for (const issue of parsed.error.issues) {
    console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
}

export const env = parsed.data;