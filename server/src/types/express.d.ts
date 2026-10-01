import type { Rol } from '../generated/prisma/client.js';

declare global {
  namespace Express {
    interface Request {
      // Usuario autenticado, disponible después del middleware "autenticar".
      usuario?: { id: string; rol: Rol };
    }
  }
}
export {};