import { Router } from 'express';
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
    ...perfilSchema,
  })
  .refine((datos) => Object.keys(datos).length > 0, 'Debe enviar al menos un campo para modificar');

// GET /api/usuarios → lista de usuarios
usuariosRouter.get('/', async (_req, res) => {
  const usuarios = await prisma.usuario.findMany({
    select: camposPublicos,
    orderBy: { nombre: 'asc' },
  });
  res.json(usuarios);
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

  const { password, desbloquear, ...resto } = datos;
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