import { Router, type Request } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { autenticar, autorizar } from '../middlewares/auth.middleware.js';
import { HttpError } from '../middlewares/error.middleware.js';
import { registrarAuditoria } from '../utils/auditoria.js';
import { validar } from '../utils/validacion.js';

export const usuariosRouter = Router();

// Todas las rutas de este archivo exigen sesión y rol de administrador (Tabla 3).
usuariosRouter.use(autenticar, autorizar('ADMINISTRADOR'));

// Campos que se devuelven. Nunca se incluye el passwordHash.
const camposPublicos = {
  id: true,
  nombre: true,
  correo: true,
  rol: true,
  activo: true,
  identificacion: true,
  cargo: true,
  dependencia: true,
  bloqueadoHasta: true,
  debeCambiarPassword: true,
  creadoEn: true,
} as const;

// Datos para el informe de comisión (formato IPSE-TH-F74). Son opcionales.
const perfilSchema = {
  identificacion: z.string().trim().max(20).nullable().optional(),
  cargo: z.string().trim().max(100).nullable().optional(),
  dependencia: z.string().trim().max(100).nullable().optional(),
};

const rolSchema = z.enum(['ADMINISTRADOR', 'COORDINADOR', 'TECNICO']);
// bcrypt solo usa los primeros 72 bytes de la contraseña.
const passwordSchema = z.string().min(8).max(72);

const crearSchema = z.object({
  nombre: z.string().trim().min(3).max(100),
  correo: z.string().trim().toLowerCase().pipe(z.email()),
  rol: rolSchema,
  password: passwordSchema,
  ...perfilSchema,
});

const editarSchema = z
  .object({
    nombre: z.string().trim().min(3).max(100).optional(),
    correo: z.string().trim().toLowerCase().pipe(z.email()).optional(),
    rol: rolSchema.optional(),
    activo: z.boolean().optional(),
    password: passwordSchema.optional(),
    desbloquear: z.literal(true).optional(), // quita el bloqueo por intentos fallidos
    confirmacion: z.string().max(72).optional(), // contraseña del administrador para acciones sensibles
    ...perfilSchema,
  })
  .refine((datos) => Object.keys(datos).length > 0, 'Debe enviar al menos un campo para modificar');

// Confirmación de identidad: para restablecer contraseñas, desactivar o eliminar cuentas
// el administrador debe escribir de nuevo su propia contraseña. Así, si alguien encuentra
// la sesión abierta en un equipo, no puede hacer esos cambios.
const MAX_REINTENTOS = 5;
async function confirmarIdentidad(req: Request, confirmacion: string | undefined, accion: string) {
  // Freno a la fuerza bruta: 5 errores en 15 minutos bloquean temporalmente estas acciones.
  const recientes = await prisma.auditoria.count({
    where: {
      accion: 'REAUTENTICACION_FALLIDA',
      usuarioId: req.usuario!.id,
      creadoEn: { gte: new Date(Date.now() - 15 * 60_000) },
    },
  });
  if (recientes >= MAX_REINTENTOS) {
    throw new HttpError(429, 'Escribiste mal tu contraseña demasiadas veces. Espera 15 minutos e inténtalo de nuevo.');
  }
  if (!confirmacion) {
    throw new HttpError(403, 'Escribe tu contraseña para confirmar esta acción.');
  }
  const admin = await prisma.usuario.findUnique({ where: { id: req.usuario!.id }, select: { passwordHash: true } });
  if (!admin || !(await bcrypt.compare(confirmacion, admin.passwordHash))) {
    await registrarAuditoria(req, { accion: 'REAUTENTICACION_FALLIDA', entidad: 'Usuario', detalle: `Al intentar: ${accion}` });
    const quedan = MAX_REINTENTOS - recientes - 1;
    throw new HttpError(
      403,
      quedan > 0
        ? `La contraseña no es correcta. Te quedan ${quedan} intento(s).`
        : 'La contraseña no es correcta. Espera 15 minutos para volver a intentarlo.',
    );
  }
}

// GET /api/usuarios → lista de usuarios
usuariosRouter.get('/', async (_req, res) => {
  const [usuarios, accesos] = await Promise.all([
    prisma.usuario.findMany({
      select: {
        ...camposPublicos,
        intentosFallidos: true,
        // Historial que impide eliminar la cuenta (visitas y seguimientos a su nombre)
        _count: { select: { visitasEjecutadas: true, visitasProgramadas: true, seguimientos: true } },
      },
      orderBy: { nombre: 'asc' },
    }),
    // Último inicio de sesión de cada usuario, tomado de la bitácora de auditoría.
    prisma.auditoria.groupBy({
      by: ['usuarioId'],
      where: { accion: 'LOGIN', usuarioId: { not: null } },
      _max: { creadoEn: true },
    }),
  ]);
  const ultimo = new Map(accesos.map((a) => [a.usuarioId, a._max.creadoEn]));
  res.json(
    usuarios.map(({ _count, ...u }) => ({
      ...u,
      ultimoAcceso: ultimo.get(u.id) ?? null,
      historial: {
        visitas: _count.visitasEjecutadas + _count.visitasProgramadas,
        seguimientos: _count.seguimientos,
      },
    })),
  );
});

// POST /api/usuarios → crear usuario (HU-02, CA1 y CA2)
usuariosRouter.post('/', async (req, res) => {
  const datos = validar(crearSchema, req.body);

  const existente = await prisma.usuario.findUnique({ where: { correo: datos.correo } });
  if (existente) {
    throw new HttpError(409, 'Ya existe un usuario con ese correo');
  }

  const usuario = await prisma.usuario.create({
    data: {
      nombre: datos.nombre,
      correo: datos.correo,
      rol: datos.rol,
      passwordHash: await bcrypt.hash(datos.password, 10),
      identificacion: datos.identificacion || null,
      cargo: datos.cargo || null,
      dependencia: datos.dependencia || null,
      debeCambiarPassword: true, // la contraseña que asigna el administrador es temporal
    },
    select: camposPublicos,
  });

  await registrarAuditoria(req, {
    accion: 'USUARIO_CREADO',
    entidad: 'Usuario',
    entidadId: usuario.id,
    detalle: `${usuario.nombre} (${usuario.correo}) · ${usuario.rol}`,
  });
  res.status(201).json(usuario);
});

// PATCH /api/usuarios/:id → editar, cambiar rol, activar/desactivar o restablecer contraseña (HU-02, CA3)
usuariosRouter.patch('/:id', async (req, res) => {
  const id = validar(z.uuid(), req.params.id);
  const datos = validar(editarSchema, req.body);

  // Evita que el administrador se bloquee a sí mismo.
  if (id === req.usuario!.id && (datos.activo === false || (datos.rol && datos.rol !== 'ADMINISTRADOR'))) {
    throw new HttpError(400, 'No puede desactivar su propia cuenta ni quitarse el rol de administrador');
  }

  const existente = await prisma.usuario.findUnique({ where: { id } });
  if (!existente) {
    throw new HttpError(404, 'Usuario no encontrado');
  }

  // Contraseñas de administradores: nunca se restablecen desde este formulario.
  if (datos.password && id === req.usuario!.id) {
    throw new HttpError(400, 'Tu propia contraseña se cambia en «Cambiar contraseña», donde se pide la actual.');
  }
  if (datos.password && existente.rol === 'ADMINISTRADOR') {
    throw new HttpError(403, 'La contraseña de otro administrador no se puede restablecer desde la aplicación: debe cambiarla él mismo.');
  }

  // Acciones sensibles: piden la contraseña del administrador.
  if (datos.password || (datos.activo === false && existente.activo)) {
    await confirmarIdentidad(
      req,
      datos.confirmacion,
      datos.password ? `restablecer la contraseña de ${existente.correo}` : `desactivar a ${existente.correo}`,
    );
  }

  // Un técnico con visitas sin terminar no se puede desactivar ni cambiar de rol: se quedarían sin responsable (RN-01).
  const dejaDeSerTecnico =
    existente.rol === 'TECNICO' && (datos.activo === false || (datos.rol !== undefined && datos.rol !== 'TECNICO'));
  if (dejaDeSerTecnico) {
    const sinTerminar = await prisma.visita.count({
      where: { tecnicoId: id, estado: { in: ['PROGRAMADA', 'EN_CURSO', 'PENDIENTE_SINCRONIZACION'] } },
    });
    if (sinTerminar > 0) {
      throw new HttpError(
        409,
        `Este técnico tiene ${sinTerminar} visita(s) programada(s) o en curso. Reasigna las programadas y espera a que termine las que están en curso.`,
      );
    }
  }

  if (datos.correo && datos.correo !== existente.correo) {
    const repetido = await prisma.usuario.findUnique({ where: { correo: datos.correo } });
    if (repetido) {
      throw new HttpError(409, 'Ya existe un usuario con ese correo');
    }
  }

  const { password, desbloquear, confirmacion, ...resto } = datos;
  const usuario = await prisma.usuario.update({
    where: { id },
    data: {
      ...resto,
      // Contraseña restablecida por el administrador: es temporal y además quita el bloqueo.
      ...(password
        ? { passwordHash: await bcrypt.hash(password, 10), debeCambiarPassword: true, intentosFallidos: 0, bloqueadoHasta: null }
        : {}),
      ...(desbloquear ? { intentosFallidos: 0, bloqueadoHasta: null } : {}),
    },
    select: camposPublicos,
  });

  // Bitácora: un evento por cada tipo de cambio.
  const quien = `${usuario.nombre} (${usuario.correo})`;
  const evento = (accion: Parameters<typeof registrarAuditoria>[1]['accion'], detalle = quien) =>
    registrarAuditoria(req, { accion, entidad: 'Usuario', entidadId: id, detalle });
  if (datos.activo === false && existente.activo) await evento('USUARIO_DESACTIVADO');
  if (datos.activo === true && !existente.activo) await evento('USUARIO_ACTIVADO');
  if (password) await evento('PASSWORD_RESTABLECIDA');
  if (desbloquear) await evento('USUARIO_DESBLOQUEADO');
  const cambios = Object.keys(resto).filter(
    (k) => k !== 'activo' && resto[k as keyof typeof resto] !== existente[k as keyof typeof existente],
  );
  if (cambios.length > 0) await evento('USUARIO_EDITADO', `${quien} · cambió: ${cambios.join(', ')}`);

  res.json(usuario);
});
// DELETE /api/usuarios/:id → elimina una cuenta que no tiene historial.
// Si la persona ya participó en visitas o seguimientos, solo se puede desactivar:
// borrarla haría perder quién hizo cada visita (trazabilidad de la evidencia).
usuariosRouter.delete('/:id', async (req, res) => {
  const id = validar(z.uuid(), req.params.id);
  const { confirmacion } = validar(z.object({ confirmacion: z.string().max(72).optional() }), req.body ?? {});
  if (id === req.usuario!.id) {
    throw new HttpError(400, 'No puede eliminar su propia cuenta');
  }

  const usuario = await prisma.usuario.findUnique({
    where: { id },
    include: { _count: { select: { visitasEjecutadas: true, visitasProgramadas: true, seguimientos: true } } },
  });
  if (!usuario) {
    throw new HttpError(404, 'Usuario no encontrado');
  }

  const visitas = usuario._count.visitasEjecutadas + usuario._count.visitasProgramadas;
  const seguimientos = usuario._count.seguimientos;
  if (visitas > 0 || seguimientos > 0) {
    const partes = [visitas > 0 && `${visitas} visita(s)`, seguimientos > 0 && `${seguimientos} seguimiento(s)`].filter(Boolean);
    throw new HttpError(
      409,
      `${usuario.nombre} tiene ${partes.join(' y ')} a su nombre. Para conservar el historial de las visitas, esta cuenta solo se puede desactivar.`,
    );
  }

  await confirmarIdentidad(req, confirmacion, `eliminar a ${usuario.correo}`);

  // Los registros técnicos de sincronización se borran con la cuenta.
  // La bitácora de auditoría se conserva (queda con el correo, sin el vínculo al usuario).
  await prisma.$transaction([
    prisma.operacionSync.deleteMany({ where: { usuarioId: id } }),
    prisma.usuario.delete({ where: { id } }),
  ]);

  await registrarAuditoria(req, {
    accion: 'USUARIO_ELIMINADO',
    entidad: 'Usuario',
    entidadId: id,
    detalle: `${usuario.nombre} (${usuario.correo}) · ${usuario.rol}`,
  });
  res.status(204).end();
});
