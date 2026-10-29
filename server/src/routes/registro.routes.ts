import { rm } from 'node:fs/promises';
import path from 'node:path';
import express, { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { autorizar } from '../middlewares/auth.middleware.js';
import { HttpError } from '../middlewares/error.middleware.js';
import { idempotente } from '../middlewares/idempotencia.middleware.js';
import { validar } from '../utils/validacion.js';
import { exigirEnCurso, visitaPropia } from '../utils/visitas.js';

// Rutas que cuelgan de una visita: /api/visitas/:id/observaciones, /evidencias y /compromisos (HU-09 a HU-11).
// "mergeParams" permite leer el :id de la visita definido en el router padre.
export const registroRouter = Router({ mergeParams: true });

// Carpeta donde se guardan las fotos (está en .gitignore; nunca se sube al repositorio).
const CARPETA_EVIDENCIAS = path.resolve(process.cwd(), 'uploads', 'evidencias');
const MAX_FOTOS_POR_VISITA = 20; // RN-09
const MAX_BYTES_FOTO = 3 * 1024 * 1024; // 3 MB; el cliente ya las comprime antes de enviarlas

// ---------- Observaciones ----------

// RN-05: descripción e importancia (baja, media o alta) son obligatorias; el estado nace como ABIERTA
// (valor por defecto en la base de datos) y solo lo cambia el coordinador en el seguimiento (HU-16).
const observacionSchema = z.object({
  descripcion: z.string().trim().min(5).max(1000),
  categoria: z.enum(['EQUIPOS', 'SEGURIDAD', 'INFRAESTRUCTURA', 'AMBIENTAL', 'SOCIAL', 'OTRA']),
  importancia: z.enum(['BAJA', 'MEDIA', 'ALTA']),
  recomendacion: z.string().trim().max(1000).nullable().optional(),
});

// Comprueba que la observación pertenece a la visita.
async function observacionDeVisita(observacionId: string, visitaId: string) {
  const observacion = await prisma.observacion.findFirst({ where: { id: observacionId, visitaId } });
  if (!observacion) {
    throw new HttpError(404, 'Observación no encontrada');
  }
  return observacion;
}

// POST /api/visitas/:id/observaciones → agregar una observación (estado inicial: Abierta)
registroRouter.post('/observaciones', autorizar('TECNICO'), idempotente('Observacion', 'CREAR'), async (req, res) => {
  const visitaId = validar(z.uuid(), req.params.id);
  const datos = validar(observacionSchema, req.body);
  exigirEnCurso((await visitaPropia(visitaId, req.usuario!.id)).estado);

  const observacion = await prisma.observacion.create({
    data: { ...datos, recomendacion: datos.recomendacion || null, visitaId },
  });
  res.status(201).json(observacion);
});

// PATCH /api/visitas/:id/observaciones/:obsId → corregir una observación mientras la visita está en curso
registroRouter.patch('/observaciones/:obsId', autorizar('TECNICO'), async (req, res) => {
  const visitaId = validar(z.uuid(), req.params.id);
  const obsId = validar(z.uuid(), req.params.obsId);
  const datos = validar(observacionSchema.partial(), req.body);
  exigirEnCurso((await visitaPropia(visitaId, req.usuario!.id)).estado);
  await observacionDeVisita(obsId, visitaId);

  const observacion = await prisma.observacion.update({
    where: { id: obsId },
    data: { ...datos, ...(datos.recomendacion !== undefined ? { recomendacion: datos.recomendacion || null } : {}) },
  });
  res.json(observacion);
});

// DELETE /api/visitas/:id/observaciones/:obsId → quitar una observación mientras la visita está en curso
registroRouter.delete('/observaciones/:obsId', autorizar('TECNICO'), async (req, res) => {
  const visitaId = validar(z.uuid(), req.params.id);
  const obsId = validar(z.uuid(), req.params.obsId);
  exigirEnCurso((await visitaPropia(visitaId, req.usuario!.id)).estado);
  await observacionDeVisita(obsId, visitaId);

  await prisma.observacion.delete({ where: { id: obsId } });
  res.status(204).end();
});

// ---------- Compromisos (HU-11) ----------

const compromisoSchema = z.object({
  accion: z.string().trim().min(5).max(500),
  responsable: z.string().trim().min(3).max(200),
  fechaLimite: z.iso.date(), // AAAA-MM-DD
  observacionId: z.uuid().nullable().optional(),
});

// RN-06: la fecha límite no puede ser anterior a la fecha de la visita.
function validarFechaLimite(fechaLimite: string, fechaVisita: Date) {
  const diaVisita = fechaVisita.toISOString().slice(0, 10);
  if (fechaLimite < diaVisita) {
    throw new HttpError(400, 'La fecha límite no puede ser anterior a la fecha de la visita');
  }
}

async function compromisoDeVisita(compromisoId: string, visitaId: string) {
  const compromiso = await prisma.compromiso.findFirst({ where: { id: compromisoId, visitaId } });
  if (!compromiso) {
    throw new HttpError(404, 'Compromiso no encontrado');
  }
  return compromiso;
}

// POST /api/visitas/:id/compromisos → registrar un compromiso (estado inicial: Pendiente)
registroRouter.post('/compromisos', autorizar('TECNICO'), idempotente('Compromiso', 'CREAR'), async (req, res) => {
  const visitaId = validar(z.uuid(), req.params.id);
  const datos = validar(compromisoSchema, req.body);
  const visita = await visitaPropia(visitaId, req.usuario!.id);
  exigirEnCurso(visita.estado);
  validarFechaLimite(datos.fechaLimite, visita.fechaProgramada);
  if (datos.observacionId) {
    await observacionDeVisita(datos.observacionId, visitaId); // CA3: solo observaciones de la misma visita
  }

  const compromiso = await prisma.compromiso.create({
    data: {
      visitaId,
      accion: datos.accion,
      responsable: datos.responsable,
      fechaLimite: new Date(`${datos.fechaLimite}T00:00:00Z`),
      observacionId: datos.observacionId ?? null,
    },
  });
  res.status(201).json(compromiso);
});

// PATCH /api/visitas/:id/compromisos/:compId → corregir un compromiso mientras la visita está en curso
registroRouter.patch('/compromisos/:compId', autorizar('TECNICO'), async (req, res) => {
  const visitaId = validar(z.uuid(), req.params.id);
  const compId = validar(z.uuid(), req.params.compId);
  const datos = validar(compromisoSchema.partial(), req.body);
  const visita = await visitaPropia(visitaId, req.usuario!.id);
  exigirEnCurso(visita.estado);
  await compromisoDeVisita(compId, visitaId);
  if (datos.fechaLimite) validarFechaLimite(datos.fechaLimite, visita.fechaProgramada);
  if (datos.observacionId) await observacionDeVisita(datos.observacionId, visitaId);

  const { fechaLimite, ...resto } = datos;
  const compromiso = await prisma.compromiso.update({
    where: { id: compId },
    data: { ...resto, ...(fechaLimite ? { fechaLimite: new Date(`${fechaLimite}T00:00:00Z`) } : {}) },
  });
  res.json(compromiso);
});

// DELETE /api/visitas/:id/compromisos/:compId → quitar un compromiso mientras la visita está en curso
registroRouter.delete('/compromisos/:compId', autorizar('TECNICO'), async (req, res) => {
  const visitaId = validar(z.uuid(), req.params.id);
  const compId = validar(z.uuid(), req.params.compId);
  exigirEnCurso((await visitaPropia(visitaId, req.usuario!.id)).estado);
  await compromisoDeVisita(compId, visitaId);

  await prisma.compromiso.delete({ where: { id: compId } });
  res.status(204).end();
});

// ---------- Evidencias fotográficas ----------

// Reconoce el formato por los primeros bytes del archivo (no se confía en lo que diga el cliente).
function tipoDeImagen(datos: Buffer): { mime: string; extension: string } | null {
  if (datos.length > 3 && datos[0] === 0xff && datos[1] === 0xd8 && datos[2] === 0xff) {
    return { mime: 'image/jpeg', extension: 'jpg' };
  }
  if (datos.length > 8 && datos.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: 'image/png', extension: 'png' };
  }
  if (datos.length > 12 && datos.toString('ascii', 0, 4) === 'RIFF' && datos.toString('ascii', 8, 12) === 'WEBP') {
    return { mime: 'image/webp', extension: 'webp' };
  }
  return null;
}

// Los datos descriptivos viajan en la URL; el cuerpo de la petición es la imagen.
const evidenciaQuerySchema = z.object({
  descripcion: z.string().trim().max(300).optional(),
  observacionId: z.uuid().optional(),
  fechaCaptura: z.iso.datetime().optional(),
});

// POST /api/visitas/:id/evidencias?descripcion=&observacionId=&fechaCaptura= → subir una foto
registroRouter.post(
  '/evidencias',
  autorizar('TECNICO'),
  idempotente('Evidencia', 'CREAR'), // la foto puede llegar desde la cola de sincronización (RN-11)
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MAX_BYTES_FOTO }),
  async (req, res) => {
    const visitaId = validar(z.uuid(), req.params.id);
    const meta = validar(evidenciaQuerySchema, req.query);
    exigirEnCurso((await visitaPropia(visitaId, req.usuario!.id)).estado);

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new HttpError(400, 'Envía una imagen JPG, PNG o WEBP');
    }
    const tipo = tipoDeImagen(req.body);
    if (!tipo) {
      throw new HttpError(400, 'El archivo no es una imagen válida (JPG, PNG o WEBP)');
    }
    if ((await prisma.evidencia.count({ where: { visitaId } })) >= MAX_FOTOS_POR_VISITA) {
      throw new HttpError(409, `Una visita admite máximo ${MAX_FOTOS_POR_VISITA} fotografías`);
    }
    if (meta.observacionId) {
      await observacionDeVisita(meta.observacionId, visitaId);
    }

    // La imagen se guarda en la base de datos (no en el disco): así sobrevive a los reinicios
    // del servidor en la nube, donde el disco se borra.
    const evidencia = await prisma.evidencia.create({
      data: {
        visitaId,
        observacionId: meta.observacionId ?? null,
        rutaArchivo: 'bd',
        datos: new Uint8Array(req.body as Buffer),
        tipoMime: tipo.mime,
        tamanoBytes: req.body.length,
        descripcion: meta.descripcion || null,
        fechaCaptura: meta.fechaCaptura ? new Date(meta.fechaCaptura) : new Date(),
      },
    });
    res.status(201).json(evidencia);
  },
);

// GET /api/visitas/:id/evidencias/:evId/archivo → la imagen (solo para quien puede ver la visita)
registroRouter.get('/evidencias/:evId/archivo', async (req, res) => {
  // El :id viene del router padre (mergeParams); TypeScript no lo deduce de esta ruta.
  const visitaId = validar(z.uuid(), (req.params as Record<string, string>).id);
  const evId = validar(z.uuid(), req.params.evId);
  const esTecnico = req.usuario!.rol === 'TECNICO';

  const evidencia = await prisma.evidencia.findFirst({
    where: { id: evId, visitaId, ...(esTecnico ? { visita: { tecnicoId: req.usuario!.id } } : {}) },
    omit: { datos: false }, // aquí sí se necesita la imagen
  });
  if (!evidencia) {
    throw new HttpError(404, 'Evidencia no encontrada');
  }

  res.set('Cache-Control', 'private, max-age=3600');
  res.type(evidencia.tipoMime);
  if (evidencia.datos) {
    res.send(Buffer.from(evidencia.datos));
  } else {
    // Fotos subidas antes de este cambio: siguen en el disco.
    res.sendFile(path.join(CARPETA_EVIDENCIAS, path.basename(evidencia.rutaArchivo)), (err) => {
      if (err && !res.headersSent) res.status(404).json({ error: 'La imagen ya no está disponible en el servidor' });
    });
  }
});

// DELETE /api/visitas/:id/evidencias/:evId → quitar una foto mientras la visita está en curso
registroRouter.delete('/evidencias/:evId', autorizar('TECNICO'), async (req, res) => {
  const visitaId = validar(z.uuid(), req.params.id);
  const evId = validar(z.uuid(), req.params.evId);
  exigirEnCurso((await visitaPropia(visitaId, req.usuario!.id)).estado);

  const evidencia = await prisma.evidencia.findFirst({ where: { id: evId, visitaId } });
  if (!evidencia) {
    throw new HttpError(404, 'Evidencia no encontrada');
  }
  await prisma.evidencia.delete({ where: { id: evId } });
  if (evidencia.rutaArchivo !== 'bd') {
    await rm(path.join(CARPETA_EVIDENCIAS, path.basename(evidencia.rutaArchivo)), { force: true });
  }
  res.status(204).end();
});
