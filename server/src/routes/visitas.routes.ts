import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { autenticar, autorizar } from '../middlewares/auth.middleware.js';
import { HttpError } from '../middlewares/error.middleware.js';
import { idempotente } from '../middlewares/idempotencia.middleware.js';
import { auditar } from '../utils/auditoria.js';
import { validar } from '../utils/validacion.js';
import { exigirEnCurso, horaDelDispositivo, visitaPropia } from '../utils/visitas.js';
import { registroRouter } from './registro.routes.js';
import { conSeguimientos, seguimientoRouter } from './seguimiento.routes.js';

export const visitasRouter = Router();
visitasRouter.use(autenticar);

// Observaciones y evidencias de cada visita (HU-09): /api/visitas/:id/observaciones, /api/visitas/:id/evidencias
visitasRouter.use('/:id', registroRouter);
// Seguimiento del coordinador a observaciones y compromisos (HU-16)
visitasRouter.use('/:id', seguimientoRouter);

const TIPOS = ['SEGUIMIENTO_OBRA', 'MANTENIMIENTO', 'VERIFICACION_TECNICA', 'CIERRE'] as const;
const ESTADOS = ['PROGRAMADA', 'EN_CURSO', 'PENDIENTE_SINCRONIZACION', 'REGISTRADA', 'REVISADA'] as const;

const programarSchema = z.object({
  proyectoId: z.uuid(),
  tecnicoId: z.uuid(),
  tipo: z.enum(TIPOS),
  fechaProgramada: z.iso.date(), // formato AAAA-MM-DD
  objetivo: z.string().trim().min(10).max(1000),
  instrucciones: z.string().trim().max(2000).nullable().optional(),
});

// Al reprogramar se puede cambiar todo excepto el proyecto (HU-06).
const reprogramarSchema = programarSchema
  .omit({ proyectoId: true })
  .partial()
  .refine((datos) => Object.keys(datos).length > 0, 'Debe enviar al menos un campo para modificar');

const filtroSchema = z.object({
  estado: z.enum(ESTADOS).optional(),
  proyectoId: z.uuid().optional(),
  tecnicoId: z.uuid().optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  departamento: z.string().trim().min(1).optional(),
});

// Fecha de hoy en Colombia, en formato AAAA-MM-DD (el servidor podría estar en otra zona horaria).
export function hoyColombia(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
}

// Convierte "2026-10-20" en una fecha sin hora, como la guarda la columna DATE de PostgreSQL.
const aFecha = (texto: string) => new Date(`${texto}T00:00:00Z`);

// RN-01: el técnico debe existir, tener rol de técnico y estar activo.
async function verificarTecnico(id: string) {
  const tecnico = await prisma.usuario.findUnique({ where: { id } });
  if (!tecnico || tecnico.rol !== 'TECNICO' || !tecnico.activo) {
    throw new HttpError(400, 'El técnico asignado no existe o no está activo');
  }
}

// Genera el siguiente código del año: VIS-2026-035, VIS-2026-036…
async function siguienteCodigo(): Promise<string> {
  const prefijo = `VIS-${hoyColombia().slice(0, 4)}-`;
  const ultima = await prisma.visita.findFirst({
    where: { codigo: { startsWith: prefijo } },
    orderBy: { codigo: 'desc' },
    select: { codigo: true },
  });
  const numero = ultima ? Number(ultima.codigo.slice(prefijo.length)) + 1 : 1;
  return `${prefijo}${String(numero).padStart(3, '0')}`;
}

// Datos del proyecto y del técnico que acompañan cada visita en las listas.
const resumen = {
  proyecto: { select: { id: true, codigo: true, nombre: true, municipio: true, departamento: true } },
  tecnico: { select: { id: true, nombre: true } },
} as const;

// Todo lo que acompaña el detalle de una visita (GET /:id y las acciones del técnico).
const detalle = {
  ...resumen,
  // En el detalle también van las coordenadas del proyecto (ubicación de referencia, HU-07)
  proyecto: { select: { ...resumen.proyecto.select, latitud: true, longitud: true } },
  // Datos del técnico y del coordinador que van en el informe de comisión (formato IPSE-TH-F74)
  tecnico: { select: { id: true, nombre: true, identificacion: true, cargo: true, dependencia: true } },
  coordinador: { select: { id: true, nombre: true, cargo: true } },
  observaciones: { orderBy: { creadoEn: 'asc' } },
  compromisos: { orderBy: { fechaLimite: 'asc' }, include: conSeguimientos },
  evidencias: { orderBy: { fechaCaptura: 'asc' } },
} as const;

// GET /api/visitas?estado=&proyectoId=&tecnicoId=&desde=&hasta= → lista con filtros
visitasRouter.get('/', async (req, res) => {
  const f = validar(filtroSchema, req.query);
  const esTecnico = req.usuario!.rol === 'TECNICO';

  const visitas = await prisma.visita.findMany({
    where: {
      ...(f.estado ? { estado: f.estado } : {}),
      ...(f.proyectoId ? { proyectoId: f.proyectoId } : {}),
      ...(f.departamento ? { proyecto: { departamento: f.departamento } } : {}), // Filtro por territorio: departamento del proyecto
      // El técnico solo ve sus visitas (RN-02); el coordinador puede filtrar por técnico.
      ...(esTecnico ? { tecnicoId: req.usuario!.id } : f.tecnicoId ? { tecnicoId: f.tecnicoId } : {}),
      ...(f.desde || f.hasta
        ? {
            fechaProgramada: {
              ...(f.desde ? { gte: aFecha(f.desde) } : {}),
              ...(f.hasta ? { lte: aFecha(f.hasta) } : {}),
            },
          }
        : {}),
    },
    orderBy: [{ fechaProgramada: 'asc' }, { codigo: 'asc' }],
    include: resumen,
  });

  res.json(visitas);
});

// GET /api/visitas/tecnicos → técnicos activos para asignar, con su carga de visitas pendientes
// (va antes de "/:id" para que Express no lo confunda con un id)
visitasRouter.get('/tecnicos', autorizar('COORDINADOR'), async (_req, res) => {
  const tecnicos = await prisma.usuario.findMany({
    where: { rol: 'TECNICO', activo: true },
    orderBy: { nombre: 'asc' },
    select: {
      id: true,
      nombre: true,
      _count: { select: { visitasEjecutadas: { where: { estado: { in: ['PROGRAMADA', 'EN_CURSO'] } } } } },
    },
  });

  res.json(tecnicos.map((t) => ({ id: t.id, nombre: t.nombre, visitasPendientes: t._count.visitasEjecutadas })));
});

// GET /api/visitas/novedades → lo que el coordinador cambió en las visitas del técnico (últimos 30 días)
visitasRouter.get('/novedades', autorizar('TECNICO'), async (req, res) => {
  const desde = new Date(Date.now() - 30 * 86_400_000);
  const visitas = await prisma.visita.findMany({
    where: { tecnicoId: req.usuario!.id },
    select: { id: true, codigo: true, fechaProgramada: true, estado: true, creadoEn: true, proyecto: { select: { municipio: true } } },
  });
  const porId = new Map(visitas.map((v) => [v.id, v]));

  const eventos = await prisma.auditoria.findMany({
    where: {
      entidad: 'Visita',
      entidadId: { in: visitas.map((v) => v.id) },
      accion: { in: ['VISITA_PROGRAMADA', 'VISITA_REPROGRAMADA', 'VISITA_REVISADA'] },
      creadoEn: { gte: desde },
    },
    orderBy: { creadoEn: 'desc' },
    take: 30,
    include: { usuario: { select: { nombre: true } } },
  });

  const novedades = eventos.map((e) => {
    const v = porId.get(e.entidadId!)!;
    return {
      id: e.id,
      tipo: e.accion === 'VISITA_PROGRAMADA' ? 'ASIGNADA' : e.accion === 'VISITA_REPROGRAMADA' ? 'REPROGRAMADA' : 'REVISADA',
      fecha: e.creadoEn,
      quien: e.usuario?.nombre ?? null,
      visita: { id: v.id, codigo: v.codigo, fechaProgramada: v.fechaProgramada, municipio: v.proyecto.municipio },
    };
  });

  // Visitas asignadas hace poco que no tienen evento en la bitácora (p. ej. las de los datos de prueba).
  const conEvento = new Set(novedades.filter((n) => n.tipo === 'ASIGNADA').map((n) => n.visita.id));
  for (const v of visitas) {
    if (v.creadoEn >= desde && v.estado === 'PROGRAMADA' && !conEvento.has(v.id)) {
      novedades.push({
        id: `nueva-${v.id}`,
        tipo: 'ASIGNADA',
        fecha: v.creadoEn,
        quien: null,
        visita: { id: v.id, codigo: v.codigo, fechaProgramada: v.fechaProgramada, municipio: v.proyecto.municipio },
      });
    }
  }
  novedades.sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  res.json(novedades.slice(0, 20));
});

// GET /api/visitas/:id → detalle completo de una visita
visitasRouter.get('/:id', async (req, res) => {
  const id = validar(z.uuid(), req.params.id);
  const esTecnico = req.usuario!.rol === 'TECNICO';

  const visita = await prisma.visita.findFirst({
    where: { id, ...(esTecnico ? { tecnicoId: req.usuario!.id } : {}) },
    include: detalle,
  });

  if (!visita) {
    throw new HttpError(404, 'Visita no encontrada');
  }

  // Lo que quedó pendiente en visitas anteriores al mismo proyecto: observaciones sin cerrar
  // y compromisos sin cumplir. Sirve al técnico para saber qué revisar en el sitio.
  const anteriores = await prisma.visita.findMany({
    where: {
      proyectoId: visita.proyectoId,
      id: { not: visita.id },
      fechaProgramada: { lte: visita.fechaProgramada },
      estado: { in: ['REGISTRADA', 'REVISADA'] },
    },
    orderBy: { fechaProgramada: 'desc' },
    select: {
      id: true,
      codigo: true,
      fechaProgramada: true,
      estadoGeneral: true,
      conclusion: true,
      recomendaciones: true,
      tecnico: { select: { nombre: true } },
      observaciones: { where: { estado: { not: 'CERRADA' } }, orderBy: { creadoEn: 'asc' } },
      compromisos: { where: { estado: { not: 'CUMPLIDO' } }, orderBy: { fechaLimite: 'asc' } },
    },
  });
  const ref = (a: (typeof anteriores)[number]) => ({ id: a.id, codigo: a.codigo, fechaProgramada: a.fechaProgramada });
  const ultima = anteriores[0];

  res.json({
    ...visita,
    antecedentes: {
      ultimaVisita: ultima
        ? {
            ...ref(ultima),
            tecnico: ultima.tecnico.nombre,
            estadoGeneral: ultima.estadoGeneral,
            conclusion: ultima.conclusion,
            recomendaciones: ultima.recomendaciones,
          }
        : null,
      observaciones: anteriores.flatMap((a) => a.observaciones.map((o) => ({ ...o, visita: ref(a) }))),
      compromisos: anteriores.flatMap((a) => a.compromisos.map((c) => ({ ...c, visita: ref(a) }))),
    },
  });
});

// POST /api/visitas → programar una visita (HU-05)
visitasRouter.post('/', autorizar('COORDINADOR'), auditar('VISITA_PROGRAMADA', 'Visita', (r) => `Fecha ${r.body?.fechaProgramada ?? ''}`), async (req, res) => {
  const datos = validar(programarSchema, req.body);

  if (datos.fechaProgramada < hoyColombia()) {
    throw new HttpError(400, 'La fecha programada no puede ser anterior a hoy');
  }

  const proyecto = await prisma.proyecto.findUnique({ where: { id: datos.proyectoId } });
  if (!proyecto) {
    throw new HttpError(400, 'El proyecto no existe');
  }
  if (proyecto.estado === 'FINALIZADO') {
    throw new HttpError(400, 'No se pueden programar visitas en un proyecto finalizado');
  }
  await verificarTecnico(datos.tecnicoId);

  const visita = await prisma.visita.create({
    data: {
      codigo: await siguienteCodigo(),
      proyectoId: datos.proyectoId,
      tecnicoId: datos.tecnicoId,
      coordinadorId: req.usuario!.id, // quien programa queda registrado como coordinador
      tipo: datos.tipo,
      objetivo: datos.objetivo,
      instrucciones: datos.instrucciones ?? null,
      fechaProgramada: aFecha(datos.fechaProgramada),
    },
    include: resumen,
  });

  res.locals.entidadId = visita.id; // para la bitácora y las novedades del técnico
  res.status(201).json(visita);
});

// PATCH /api/visitas/:id → reprogramar o reasignar una visita que no ha iniciado (HU-06, RN-03)
visitasRouter.patch('/:id', autorizar('COORDINADOR'), auditar('VISITA_REPROGRAMADA', 'Visita', (r) => `Fecha ${r.body?.fechaProgramada ?? ''}`), async (req, res) => {
  const id = validar(z.uuid(), req.params.id);
  const datos = validar(reprogramarSchema, req.body);

  const actual = await prisma.visita.findUnique({ where: { id } });
  if (!actual) {
    throw new HttpError(404, 'Visita no encontrada');
  }
  if (actual.estado !== 'PROGRAMADA') {
    throw new HttpError(409, 'Solo se pueden modificar visitas programadas que aún no han iniciado');
  }
  if (datos.fechaProgramada && datos.fechaProgramada < hoyColombia()) {
    throw new HttpError(400, 'La fecha programada no puede ser anterior a hoy');
  }
  if (datos.tecnicoId) {
    await verificarTecnico(datos.tecnicoId);
  }

  const { fechaProgramada, ...resto } = datos;
  const visita = await prisma.visita.update({
    where: { id },
    data: {
      ...resto,
      ...(fechaProgramada ? { fechaProgramada: aFecha(fechaProgramada) } : {}),
    },
    include: resumen,
  });

  res.json(visita);
});

// ---------- Registro de la visita en campo (HU-08) ----------

const ESTADOS_GENERALES = ['SIN_NOVEDADES', 'CON_NOVEDADES', 'CRITICO'] as const;

const textoOpcional = (max: number) => z.string().trim().max(max).nullable().optional();
const cantidadOpcional = z.number().int().min(0).max(100000).nullable().optional();

// Personas que acompañaron la visita (tabla de asistentes del informe de comisión).
const asistenteSchema = z.object({
  nombre: z.string().trim().min(2).max(100),
  cargo: z.string().trim().max(100),
  entidad: z.string().trim().max(100),
});

// Datos que el técnico diligencia en campo. Todos son opcionales mientras sea un borrador.
const registroSchema = z.object({
  latitud: z.number().min(-90).max(90).nullable().optional(),
  longitud: z.number().min(-180).max(180).nullable().optional(),
  participantes: z.string().trim().max(500).nullable().optional(),
  avanceObservado: z.number().int().min(0).max(100).nullable().optional(),
  estadoGeneral: z.enum(ESTADOS_GENERALES).nullable().optional(),
  conclusion: z.string().trim().max(3000).nullable().optional(),
  // Campos del informe de comisión (formato IPSE-TH-F74)
  asistentes: z.array(asistenteSchema).max(30).optional(),
  actividades: textoOpcional(5000),
  verificaciones: z.array(z.string().trim().min(1).max(150)).max(20).optional(),
  equiposUtilizados: textoOpcional(500),
  identificacionEtnica: textoOpcional(100),
  situacionEncontrada: textoOpcional(2000),
  ordenPublico: textoOpcional(500),
  recomendaciones: textoOpcional(3000),
  solucionesInstaladas: cantidadOpcional,
  solucionesVerificadas: cantidadOpcional,
});

// Las soluciones verificadas (muestreo) no pueden ser más que las instaladas.
function revisarMuestreo(final: { solucionesInstaladas: number | null; solucionesVerificadas: number | null }) {
  const { solucionesInstaladas: instaladas, solucionesVerificadas: verificadas } = final;
  if (instaladas !== null && verificadas !== null && verificadas > instaladas) {
    throw new HttpError(400, 'Las soluciones verificadas no pueden ser más que las instaladas');
  }
}

// Al finalizar puede llegar la hora real de cierre, registrada en el dispositivo sin conexión.
const finalizarSchema = registroSchema.extend({ horaFin: z.iso.datetime().optional() });

// POST /api/visitas/:id/iniciar → el técnico inicia la visita (HU-08, CA1)
visitasRouter.post('/:id/iniciar', autorizar('TECNICO'), idempotente('Visita', 'ACTUALIZAR'), async (req, res) => {
  const id = validar(z.uuid(), req.params.id);
  // La hora de inicio puede venir del dispositivo (si se inició sin conexión).
  const { horaInicio } = validar(z.object({ horaInicio: z.iso.datetime().optional() }), req.body ?? {});
  const actual = await visitaPropia(id, req.usuario!.id);

  if (actual.estado !== 'PROGRAMADA') {
    throw new HttpError(409, 'La visita ya fue iniciada');
  }
  // La columna es DATE (medianoche UTC); se compara solo la parte AAAA-MM-DD.
  if (actual.fechaProgramada.toISOString().slice(0, 10) > hoyColombia()) {
    throw new HttpError(409, 'La visita solo se puede iniciar desde la fecha programada');
  }

  const visita = await prisma.visita.update({
    where: { id },
    data: { estado: 'EN_CURSO', horaInicio: horaDelDispositivo(horaInicio) },
    include: detalle,
  });
  res.json(visita);
});

// PATCH /api/visitas/:id/registro → guardar borrador del registro en campo (HU-08)
visitasRouter.patch('/:id/registro', autorizar('TECNICO'), idempotente('Visita', 'ACTUALIZAR'), async (req, res) => {
  const id = validar(z.uuid(), req.params.id);
  const datos = validar(registroSchema, req.body);
  const actual = await visitaPropia(id, req.usuario!.id);
  exigirEnCurso(actual.estado);
  revisarMuestreo({ ...actual, ...datos });

  const visita = await prisma.visita.update({ where: { id }, data: datos, include: detalle });
  res.json(visita);
});

// POST /api/visitas/:id/finalizar → guarda los últimos datos y cierra el registro (HU-08, CA3)
visitasRouter.post('/:id/finalizar', autorizar('TECNICO'), idempotente('Visita', 'ACTUALIZAR'), auditar('VISITA_FINALIZADA', 'Visita'), async (req, res) => {
  const id = validar(z.uuid(), req.params.id);
  const { horaFin, ...datos } = validar(finalizarSchema, req.body ?? {});
  const actual = await visitaPropia(id, req.usuario!.id);
  exigirEnCurso(actual.estado);

  // RN-04: solo se finaliza con fecha de ejecución (hora de inicio), objetivo, estado general y conclusión.
  const final = { ...actual, ...datos };
  const faltan: string[] = [];
  if (!final.horaInicio) faltan.push('fecha de ejecución');
  if (!final.objetivo?.trim()) faltan.push('objetivo');
  if (!final.estadoGeneral) faltan.push('estado general');
  if (!final.conclusion?.trim()) faltan.push('conclusión');
  // El informe de comisión exige el relato de las actividades realizadas.
  if (!final.actividades?.trim()) faltan.push('actividades realizadas');
  if (faltan.length > 0) {
    throw new HttpError(400, `Para finalizar la visita falta: ${faltan.join(', ')}`);
  }
  revisarMuestreo(final);

  const visita = await prisma.visita.update({
    where: { id },
    data: { ...datos, estado: 'REGISTRADA', horaFin: horaDelDispositivo(horaFin) },
    include: detalle,
  });
  res.json(visita);
});

// ---------- Revisión del coordinador (HU-15) ----------

// POST /api/visitas/:id/revisar → el coordinador valida el registro; desde aquí el técnico ya no puede modificarlo (RN-10)
visitasRouter.post('/:id/revisar', autorizar('COORDINADOR'), auditar('VISITA_REVISADA', 'Visita'), async (req, res) => {
  const id = validar(z.uuid(), req.params.id);
  const actual = await prisma.visita.findUnique({ where: { id } });
  if (!actual) {
    throw new HttpError(404, 'Visita no encontrada');
  }
  if (actual.estado !== 'REGISTRADA') {
    throw new HttpError(409, 'Solo se pueden revisar visitas en estado registrada');
  }

  const visita = await prisma.visita.update({
    where: { id },
    data: { estado: 'REVISADA', revisadaEn: new Date() },
    include: detalle,
  });
  res.json(visita);
});
