import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { firmarToken } from '../utils/jwt.js';
import { autenticar } from '../middlewares/auth.middleware.js';
import { HttpError } from '../middlewares/error.middleware.js';

export const authRouter = Router();

const loginSchema = z.object({
  correo: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
});

// Hash de referencia: se compara aunque el correo no exista, para que la respuesta
// tarde lo mismo y no revele qué correos están registrados.
const HASH_REFERENCIA = bcrypt.hashSync('usuario-inexistente', 10);

// POST /api/auth/login → inicia sesión y devuelve el token (HU-01)
authRouter.post('/login', async (req, res) => {
  const datos = loginSchema.safeParse(req.body);
  if (!datos.success) {
    throw new HttpError(400, 'Debe enviar un correo válido y una contraseña');
  }

  const { correo, password } = datos.data;
  const usuario = await prisma.usuario.findUnique({ where: { correo } });
  const coincide = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_REFERENCIA);

  // Mensaje genérico: no se indica si falló el correo o la contraseña (HU-01, CA2).
  if (!usuario || !coincide || !usuario.activo) {
    throw new HttpError(401, 'Correo o contraseña incorrectos');
  }

  const token = await firmarToken({ id: usuario.id, rol: usuario.rol });

  res.json({
    token,
    usuario: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol },
  });
});

// GET /api/auth/me → devuelve los datos del usuario autenticado
authRouter.get('/me', autenticar, async (req, res) => {
  const usuario = await prisma.usuario.findUnique({
    where: { id: req.usuario!.id },
    select: { id: true, nombre: true, correo: true, rol: true },
  });
  res.json(usuario);
});