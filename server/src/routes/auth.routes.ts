import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { firmarToken } from '../utils/jwt.js';
import { autenticar } from '../middlewares/auth.middleware.js';
import { HttpError } from '../middlewares/error.middleware.js';
import { registrarAuditoria } from '../utils/auditoria.js';
import { MAX_INTENTOS, MINUTOS_BLOQUEO, passwordSeguraSchema } from '../utils/password.js';
import { validar } from '../utils/validacion.js';

export const authRouter = Router();

const loginSchema = z.object({
  correo: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
});

// Hash de referencia: se compara aunque el correo no exista, para que la respuesta
// tarde lo mismo y no revele qué correos están registrados.
const HASH_REFERENCIA = bcrypt.hashSync('usuario-inexistente', 10);

const horaColombia = (fecha: Date) =>
  fecha.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });

// Datos del usuario que recibe el cliente.
const datosPublicos = (u: { id: string; nombre: string; correo: string; rol: string; debeCambiarPassword: boolean }) => ({
  id: u.id,
  nombre: u.nombre,
  correo: u.correo,
  rol: u.rol,
  debeCambiarPassword: u.debeCambiarPassword,
});

// POST /api/auth/login → inicia sesión y devuelve el token (HU-01)
authRouter.post('/login', async (req, res) => {
  const datos = loginSchema.safeParse(req.body);
  if (!datos.success) {
    throw new HttpError(400, 'Debe enviar un correo válido y una contraseña');
  }

  const { correo, password } = datos.data;
  const usuario = await prisma.usuario.findUnique({ where: { correo } });

  // Cuenta bloqueada por intentos fallidos: no se revisa la contraseña hasta que pase el tiempo.
  if (usuario?.bloqueadoHasta && usuario.bloqueadoHasta > new Date()) {
    await registrarAuditoria(req, { accion: 'LOGIN_BLOQUEADO', usuarioId: usuario.id, correo, entidad: 'Usuario' });
    throw new HttpError(
      423,
      `La cuenta está bloqueada por varios intentos fallidos. Intenta de nuevo después de las ${horaColombia(usuario.bloqueadoHasta)} o pide al administrador que la desbloquee.`,
    );
  }

  const coincide = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_REFERENCIA);

  // Mensaje genérico: no se indica si falló el correo o la contraseña (HU-01, CA2).
  if (!usuario || !coincide || !usuario.activo) {
    if (usuario && !coincide) {
      // Cuenta los intentos fallidos; al llegar al máximo, bloquea la cuenta unos minutos.
      const intentos = usuario.intentosFallidos + 1;
      const bloquear = intentos >= MAX_INTENTOS;
      await prisma.usuario.update({
        where: { id: usuario.id },
        data: bloquear
          ? { intentosFallidos: 0, bloqueadoHasta: new Date(Date.now() + MINUTOS_BLOQUEO * 60_000) }
          : { intentosFallidos: intentos },
      });
      await registrarAuditoria(req, {
        accion: bloquear ? 'CUENTA_BLOQUEADA' : 'LOGIN_FALLIDO',
        usuarioId: usuario.id,
        correo,
        entidad: 'Usuario',
        detalle: bloquear ? `${MAX_INTENTOS} intentos fallidos seguidos` : `Intento ${intentos} de ${MAX_INTENTOS}`,
      });
      if (bloquear) {
        throw new HttpError(
          423,
          `Por seguridad, la cuenta quedó bloqueada ${MINUTOS_BLOQUEO} minutos después de ${MAX_INTENTOS} intentos fallidos.`,
        );
      }
    } else {
      await registrarAuditoria(req, {
        accion: 'LOGIN_FALLIDO',
        usuarioId: usuario?.id ?? null,
        correo,
        detalle: usuario ? 'Cuenta inactiva' : 'Correo no registrado',
      });
    }
    throw new HttpError(401, 'Correo o contraseña incorrectos');
  }

  // Ingreso correcto: se reinician los intentos fallidos.
  if (usuario.intentosFallidos > 0 || usuario.bloqueadoHasta) {
    await prisma.usuario.update({ where: { id: usuario.id }, data: { intentosFallidos: 0, bloqueadoHasta: null } });
  }
  await registrarAuditoria(req, { accion: 'LOGIN', usuarioId: usuario.id, correo, entidad: 'Usuario' });

  const token = await firmarToken({ id: usuario.id, rol: usuario.rol });
  res.json({ token, usuario: datosPublicos(usuario) });
});

// GET /api/auth/me → devuelve los datos del usuario autenticado
authRouter.get('/me', autenticar, async (req, res) => {
  const usuario = await prisma.usuario.findUnique({
    where: { id: req.usuario!.id },
    select: { id: true, nombre: true, correo: true, rol: true, debeCambiarPassword: true },
  });
  res.json(usuario);
});

const cambioSchema = z.object({
  actual: z.string().min(1),
  nueva: passwordSeguraSchema,
});

// POST /api/auth/cambiar-password → el usuario cambia su propia contraseña
// (obligatorio después de que el administrador le asigna una temporal).
authRouter.post('/cambiar-password', autenticar, async (req, res) => {
  const { actual, nueva } = validar(cambioSchema, req.body);
  const usuario = await prisma.usuario.findUniqueOrThrow({ where: { id: req.usuario!.id } });

  if (!(await bcrypt.compare(actual, usuario.passwordHash))) {
    throw new HttpError(400, 'La contraseña actual no es correcta');
  }
  if (await bcrypt.compare(nueva, usuario.passwordHash)) {
    throw new HttpError(400, 'La nueva contraseña debe ser diferente a la actual');
  }

  const actualizado = await prisma.usuario.update({
    where: { id: usuario.id },
    data: { passwordHash: await bcrypt.hash(nueva, 10), debeCambiarPassword: false, passwordCambiadaEn: new Date() },
  });
  await registrarAuditoria(req, { accion: 'CAMBIO_PASSWORD', entidad: 'Usuario', entidadId: usuario.id });
  res.json(datosPublicos(actualizado));
});
