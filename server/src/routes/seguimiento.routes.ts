import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { autorizar } from '../middlewares/auth.middleware.js';
import { HttpError } from '../middlewares/error.middleware.js';
import { auditar } from '../utils/auditoria.js';
import { validar } from '../utils/validacion.js';

// Seguimiento del coordinador sobre una visita ya registrada (HU-16):
// /api/visitas/:id/compromisos/:compId/seguimientos y /api/visitas/:id/observaciones/:obsId/estado
export const seguimientoRouter = Router({ mergeParams: true });
// Cada ruta exige rol COORDINADOR por separado. Un router.use(autorizar(...)) aquí bloquearía
// también las demás rutas de /api/visitas/:id que pasan por este router sin coincidir.

const ESTADOS_COMPROMISO = ['PENDIENTE', 'EN_PROGRESO', 'CUMPLIDO'] as const;
const ESTADOS_OBSERVACION = ['ABIERTA', 'EN_SEGUIMIENTO', 'CERRADA'] as const;

// Historial de seguimiento que acompaña a cada compromiso, con el nombre de quien lo registró.
export const conSeguimientos = {
  seguimientos: { orderBy: { fecha: 'asc' }, include: { usuario: { select: { nombre: true } } } },
} as const;

// El seguimiento solo tiene sentido cuando el técnico ya entregó el registro.
async function visitaRegistrada(visitaId: string) {
  const visita = await prisma.visita.findUnique({ where: { id: visitaId } });
  if (!visita) {
    throw new HttpError(404, 'Visita no encontrada');
  }
  if (visita.estado !== 'REGISTRADA' && visita.estado !== 'REVISADA') {
    throw new HttpError(409, 'El seguimiento se hace sobre visitas ya registradas por el técnico');
  }
  return visita;
}

const seguimientoSchema = z.object({
  estadoNuevo: z.enum(ESTADOS_COMPROMISO),
  nota: z.string().trim().min(3).max(1000),
});

// POST /api/visitas/:id/compromisos/:compId/seguimientos → cambiar estado del compromiso con una nota (HU-16, CA1)
seguimientoRouter.post('/compromisos/:compId/seguimientos', autorizar('COORDINADOR'), auditar('COMPROMISO_SEGUIMIENTO', 'Compromiso', (r) => `Nuevo estado: ${r.body?.estadoNuevo ?? ''}`), async (req, res) => {
  const visitaId = validar(z.uuid(), (req.params as Record<string, string>).id); // :id del router padre
  const compId = validar(z.uuid(), req.params.compId);
  const datos = validar(seguimientoSchema, req.body);
  await visitaRegistrada(visitaId);

  const compromiso = await prisma.compromiso.findFirst({ where: { id: compId, visitaId } });
  if (!compromiso) {
    throw new HttpError(404, 'Compromiso no encontrado');
  }

  // La nota y el cambio de estado se guardan juntos: o se guardan los dos o ninguno.
  const [, actualizado] = await prisma.$transaction([
    prisma.seguimiento.create({
      data: {
        compromisoId: compId,
        usuarioId: req.usuario!.id, // queda registrado quién hizo el seguimiento
        estadoAnterior: compromiso.estado,
        estadoNuevo: datos.estadoNuevo,
        nota: datos.nota,
      },
    }),
    prisma.compromiso.update({
      where: { id: compId },
      data: { estado: datos.estadoNuevo },
      include: conSeguimientos,
    }),
  ]);
  res.status(201).json(actualizado);
});

// PATCH /api/visitas/:id/observaciones/:obsId/estado → abrir, poner en seguimiento o cerrar una observación
seguimientoRouter.patch('/observaciones/:obsId/estado', autorizar('COORDINADOR'), auditar('OBSERVACION_ESTADO', 'Observacion', (r) => `Nuevo estado: ${r.body?.estado ?? ''}`), async (req, res) => {
  const visitaId = validar(z.uuid(), (req.params as Record<string, string>).id); // :id del router padre
  const obsId = validar(z.uuid(), req.params.obsId);
  const { estado } = validar(z.object({ estado: z.enum(ESTADOS_OBSERVACION) }), req.body);
  await visitaRegistrada(visitaId);

  const observacion = await prisma.observacion.findFirst({ where: { id: obsId, visitaId } });
  if (!observacion) {
    throw new HttpError(404, 'Observación no encontrada');
  }

  // RN-08: una observación solo se cierra cuando todos sus compromisos están cumplidos (HU-16, CA3).
  if (estado === 'CERRADA') {
    const sinCumplir = await prisma.compromiso.count({ where: { observacionId: obsId, estado: { not: 'CUMPLIDO' } } });
    if (sinCumplir > 0) {
      throw new HttpError(
        409,
        `No se puede cerrar: la observación tiene ${sinCumplir} compromiso(s) sin cumplir`,
      );
    }
  }

  const actualizada = await prisma.observacion.update({ where: { id: obsId }, data: { estado } });
  res.json(actualizada);
});
