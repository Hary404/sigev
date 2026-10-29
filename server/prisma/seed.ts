import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { datosMasivos } from './seed-masivo.js';

dotenv.config({ quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

// Contraseña común para todos los usuarios de prueba (solo entorno de desarrollo).
const CLAVE_DEMO = 'Sigev2026*';

async function main() {
  console.log('Limpiando datos anteriores...');
  // Se borra en orden inverso a las dependencias entre tablas.
  await prisma.auditoria.deleteMany();
  await prisma.seguimiento.deleteMany();
  await prisma.operacionSync.deleteMany();
  await prisma.evidencia.deleteMany();
  await prisma.compromiso.deleteMany();
  await prisma.observacion.deleteMany();
  await prisma.visita.deleteMany();
  await prisma.proyecto.deleteMany();
  await prisma.usuario.deleteMany();

  console.log('Creando usuarios...');
  const passwordHash = await bcrypt.hash(CLAVE_DEMO, 10);

  const admin = await prisma.usuario.create({
    data: { nombre: 'Administrador SIGEV', correo: 'admin@sigev.test', passwordHash, rol: 'ADMINISTRADOR' },
  });
  const coordinadora = await prisma.usuario.create({
    data: {
      nombre: 'María Gómez', correo: 'coordinador@sigev.test', passwordHash, rol: 'COORDINADOR',
      identificacion: '1.000.000.001', cargo: 'Profesional de seguimiento', dependencia: 'Subdirección de Contratos y Seguimiento',
    },
  });
  const luis = await prisma.usuario.create({
    data: {
      nombre: 'Luis Moreno', correo: 'lmoreno@sigev.test', passwordHash, rol: 'TECNICO',
      identificacion: '1.000.000.002', cargo: 'Contratista / 101-2026', dependencia: 'Subdirección de Contratos y Seguimiento',
    },
  });
  const jorge = await prisma.usuario.create({
    data: {
      nombre: 'Jorge Rojas', correo: 'jrojas@sigev.test', passwordHash, rol: 'TECNICO',
      identificacion: '1.000.000.003', cargo: 'Contratista / 102-2026', dependencia: 'Subdirección de Contratos y Seguimiento',
    },
  });
  const andres = await prisma.usuario.create({
    data: {
      nombre: 'Andrés Castro', correo: 'acastro@sigev.test', passwordHash, rol: 'TECNICO',
      identificacion: '1.000.000.004', cargo: 'Contratista / 103-2026', dependencia: 'Subdirección de Contratos y Seguimiento',
    },
  });

  console.log('Creando proyectos de referencia...');
  const pry009 = await prisma.proyecto.create({
    data: {
      codigo: 'PRY-009', nombre: 'Minirred híbrida solar-diésel',
      departamento: 'Vaupés', municipio: 'Mitú', latitud: 1.2536, longitud: -70.2346,
    },
  });
  const pry014 = await prisma.proyecto.create({
    data: {
      codigo: 'PRY-014', nombre: 'Sistema solar fotovoltaico',
      departamento: 'Chocó', municipio: 'Nuquí', latitud: 5.7106, longitud: -77.2706,
    },
  });
  const pry022 = await prisma.proyecto.create({
    data: {
      codigo: 'PRY-022', nombre: 'Planta diésel',
      departamento: 'Guainía', municipio: 'Inírida', latitud: 3.8653, longitud: -67.9239,
    },
  });
  const pry031 = await prisma.proyecto.create({
    data: {
      codigo: 'PRY-031', nombre: 'Pequeña central hidroeléctrica',
      departamento: 'Chocó', municipio: 'Bahía Solano', latitud: 6.2231, longitud: -77.4031,
    },
  });

  console.log('Creando visitas...');
  // Visita revisada
  await prisma.visita.create({
    data: {
      codigo: 'VIS-2026-030', proyectoId: pry014.id, tecnicoId: luis.id, coordinadorId: coordinadora.id,
      tipo: 'SEGUIMIENTO_OBRA', objetivo: 'Verificar el avance de la instalación de paneles solares.',
      fechaProgramada: new Date('2026-09-25'),
      horaInicio: new Date('2026-09-25T13:30:00Z'), horaFin: new Date('2026-09-25T16:10:00Z'),
      latitud: 5.7106, longitud: -77.2706,
      asistentes: [
        { nombre: 'Luis Moreno', cargo: 'Apoyo a la supervisión', entidad: 'IPSE' },
        { nombre: 'Carlos Palacios', cargo: 'Operador local', entidad: 'Junta de acción comunal' },
      ],
      avanceObservado: 60, estadoGeneral: 'SIN_NOVEDADES',
      actividades: 'Recorrido por los puntos de instalación con el operador local.\nRevisión de la estructura de soporte de los paneles y del cuarto de baterías.',
      verificaciones: ['Materiales según especificaciones técnicas del contrato', 'Dados y mástiles de paneles (orientación según la trayectoria del sol)'],
      equiposUtilizados: 'N/A', identificacionEtnica: 'Afrodescendiente',
      situacionEncontrada: 'Normal, sin novedades.', ordenPublico: 'No se presentaron problemas de orden público.',
      solucionesInstaladas: 40, solucionesVerificadas: 5,
      conclusion: 'La instalación avanza según lo previsto.',
      estado: 'REVISADA', revisadaEn: new Date('2026-09-27T15:00:00Z'),
    },
  });

  // Visita registrada, con observaciones y compromisos (Figura 5 del informe)
  const vis029 = await prisma.visita.create({
    data: {
      codigo: 'VIS-2026-029', proyectoId: pry031.id, tecnicoId: jorge.id, coordinadorId: coordinadora.id,
      tipo: 'SEGUIMIENTO_OBRA', objetivo: 'Revisar el estado de la captación y de la red de distribución.',
      fechaProgramada: new Date('2026-09-23'),
      horaInicio: new Date('2026-09-23T13:40:00Z'), horaFin: new Date('2026-09-23T17:15:00Z'),
      latitud: 6.2231, longitud: -77.4031,
      asistentes: [
        { nombre: 'Jorge Rojas', cargo: 'Apoyo a la supervisión', entidad: 'IPSE' },
        { nombre: 'Ana Mosquera', cargo: 'Operadora local', entidad: 'Asociación de usuarios' },
        { nombre: 'Pedro Hurtado', cargo: 'Representante comunitario', entidad: 'Consejo comunitario' },
      ],
      avanceObservado: 85, estadoGeneral: 'CON_NOVEDADES',
      actividades:
        'Inspección de la bocatoma y de la compuerta de captación.\nRecorrido por la red de distribución con el operador local.\nReunión con el representante comunitario para socializar los hallazgos.',
      verificaciones: [
        'Cantidades de obra contratadas frente a ejecutadas',
        'Sistema de puesta a tierra',
        'Medición de voltajes de paneles, baterías y tomacorrientes',
      ],
      equiposUtilizados: 'Multímetro, cámara del celular', identificacionEtnica: 'Afrodescendiente',
      situacionEncontrada: 'La central opera con capacidad reducida por una fuga en la compuerta de captación.',
      ordenPublico: 'No se presentaron problemas de orden público.',
      recomendaciones: 'Priorizar la reparación de la compuerta antes de la temporada de lluvias.',
      conclusion: 'La central opera con capacidad reducida por la fuga en la compuerta de captación.',
      estado: 'REGISTRADA',
    },
  });

  const obsCompuerta = await prisma.observacion.create({
    data: {
      visitaId: vis029.id, descripcion: 'Fuga en la compuerta de captación',
      categoria: 'INFRAESTRUCTURA', importancia: 'ALTA', estado: 'EN_SEGUIMIENTO',
      recomendacion: 'Reparar o reemplazar el sello de la compuerta.',
    },
  });
  const obsSenal = await prisma.observacion.create({
    data: {
      visitaId: vis029.id, descripcion: 'Falta señalización de riesgo eléctrico',
      categoria: 'SEGURIDAD', importancia: 'MEDIA',
    },
  });
  const obsVegetacion = await prisma.observacion.create({
    data: {
      visitaId: vis029.id, descripcion: 'Vegetación cercana a la línea de distribución',
      categoria: 'AMBIENTAL', importancia: 'BAJA',
    },
  });

  // Fecha límite ya pasada y sin cumplir: el sistema la mostrará como vencida (RN-07)
  await prisma.compromiso.create({
    data: {
      visitaId: vis029.id, observacionId: obsCompuerta.id, accion: 'Reparar compuerta de captación',
      responsable: 'Contratista PRY-031', fechaLimite: new Date('2026-09-26'),
    },
  });
  const compSenal = await prisma.compromiso.create({
    data: {
      visitaId: vis029.id, observacionId: obsSenal.id, accion: 'Instalar señalización de seguridad',
      responsable: 'Operador local', fechaLimite: new Date('2026-10-02'), estado: 'EN_PROGRESO',
    },
  });
  await prisma.compromiso.create({
    data: {
      visitaId: vis029.id, observacionId: obsVegetacion.id, accion: 'Podar vegetación en la línea',
      responsable: 'Operador local', fechaLimite: new Date('2026-10-08'),
    },
  });
  await prisma.seguimiento.create({
    data: {
      compromisoId: compSenal.id, usuarioId: coordinadora.id,
      estadoAnterior: 'PENDIENTE', estadoNuevo: 'EN_PROGRESO',
      nota: 'El operador confirmó la compra de las señales.',
    },
  });

  // Visita en curso
  await prisma.visita.create({
    data: {
      codigo: 'VIS-2026-033', proyectoId: pry009.id, tecnicoId: jorge.id, coordinadorId: coordinadora.id,
      tipo: 'MANTENIMIENTO', objetivo: 'Revisar el banco de baterías y el tablero de control.',
      fechaProgramada: new Date('2026-10-01'), horaInicio: new Date('2026-10-01T14:00:00Z'),
      estado: 'EN_CURSO',
    },
  });

  // Visita programada
  await prisma.visita.create({
    data: {
      codigo: 'VIS-2026-034', proyectoId: pry014.id, tecnicoId: luis.id, coordinadorId: coordinadora.id,
      tipo: 'SEGUIMIENTO_OBRA',
      objetivo: 'Verificar el avance de la instalación de paneles y el estado del banco de baterías.',
      instrucciones: 'Tomar registro fotográfico del cuarto de baterías.',
      fechaProgramada: new Date('2026-10-02'),
    },
  });

  await datosDePrueba({ coordinadora, luis, jorge, andres, pry009, pry014, pry022 });
  await datosMasivos(prisma, { passwordHash, admin, coordinadora, tecnicosBase: [luis, jorge, andres] });

  console.log('\nDatos simulados creados.');
  console.log(`   Usuarios de prueba (contraseña para todos: ${CLAVE_DEMO}):`);
  console.log('   - admin@sigev.test        (Administrador)');
  console.log('   - coordinador@sigev.test  (Coordinador)');
  console.log('   - lmoreno@sigev.test      (Técnico)');
  console.log('   - jrojas@sigev.test       (Técnico)');
  console.log('   - acastro@sigev.test      (Técnico)');
  console.log('   - cmendoza@sigev.test     (Coordinador)');
  console.log('   - druiz, cherrera, nvargas, smunoz, ymosquera, fcuero @sigev.test (Técnicos)');
}

main()
  .catch((error) => {
    console.error('Error al crear los datos simulados:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


// ---------- Más datos de prueba (fechas relativas al día en que se corre el seed) ----------

type Id = { id: string };

// Fecha de hoy en Colombia, más o menos "dias".
function dia(dias: number): Date {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const fecha = new Date(`${hoy}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha;
}
// Fecha y hora de Colombia (UTC-5).
const hora = (dias: number, h: number, m = 0) => new Date(dia(dias).getTime() + ((h + 5) * 60 + m) * 60_000);

async function datosDePrueba(r: {
  coordinadora: Id; luis: Id; jorge: Id; andres: Id; pry009: Id; pry014: Id; pry022: Id;
}) {
  console.log('Creando más proyectos y visitas de prueba...');
  const proyecto = (codigo: string, nombre: string, departamento: string, municipio: string, latitud: number, longitud: number,
    estado: 'PLANIFICADO' | 'EN_EJECUCION' | 'SUSPENDIDO' | 'FINALIZADO' = 'EN_EJECUCION') =>
    prisma.proyecto.create({ data: { codigo, nombre, departamento, municipio, latitud, longitud, estado } });

  const pry035 = await proyecto('PRY-035', 'Sistemas solares individuales', 'Amazonas', 'Leticia', -4.215, -69.94);
  const pry038 = await proyecto('PRY-038', 'Minirred híbrida solar-diésel', 'Vichada', 'Puerto Carreño', 6.189, -67.486);
  const pry041 = await proyecto('PRY-041', 'Parque híbrido eólico-solar', 'La Guajira', 'Uribia', 11.714, -72.266);
  const pry044 = await proyecto('PRY-044', 'Pequeña central hidroeléctrica', 'Cauca', 'Timbiquí', 2.772, -77.665);
  const pry047 = await proyecto('PRY-047', 'Sistema solar fotovoltaico', 'Cauca', 'Guapi', 2.571, -77.886, 'SUSPENDIDO');
  const pry050 = await proyecto('PRY-050', 'Electrificación rural solar', 'Meta', 'La Macarena', 2.183, -73.785, 'PLANIFICADO');
  await proyecto('PRY-053', 'Planta diésel con almacenamiento', 'Chocó', 'Acandí', 8.511, -77.279, 'FINALIZADO');

  let consecutivo = 35;
  const visita = (datos: {
    proyecto: Id; tecnico: Id; tipo: 'SEGUIMIENTO_OBRA' | 'MANTENIMIENTO' | 'VERIFICACION_TECNICA' | 'CIERRE';
    dias: number; objetivo: string; instrucciones?: string;
    estado?: 'PROGRAMADA' | 'EN_CURSO' | 'REGISTRADA' | 'REVISADA';
    registro?: Record<string, unknown>;
  }) => {
    const { proyecto: p, tecnico, dias, estado = 'PROGRAMADA', registro = {}, ...resto } = datos;
    return prisma.visita.create({
      data: {
        codigo: `VIS-2026-${String(consecutivo++).padStart(3, '0')}`,
        proyectoId: p.id, tecnicoId: tecnico.id, coordinadorId: r.coordinadora.id,
        fechaProgramada: dia(dias), estado, ...resto, ...registro,
      },
    });
  };

  // Registro completo de una visita ya finalizada (lo que pide el informe de comisión).
  const completo = (dias: number, extra: Record<string, unknown>) => ({
    horaInicio: hora(dias, 8, 30), horaFin: hora(dias, 15, 10),
    equiposUtilizados: 'Multímetro, pinza amperimétrica, cámara del celular',
    identificacionEtnica: 'N/A',
    situacionEncontrada: 'Normal, sin novedades de orden técnico mayores.',
    ordenPublico: 'No se presentaron problemas de orden público.',
    verificaciones: [
      'Materiales según especificaciones técnicas del contrato',
      'Cantidades de obra contratadas frente a ejecutadas',
      'Sistema de puesta a tierra',
      'Medición de voltajes de paneles, baterías y tomacorrientes',
    ],
    ...extra,
  });

  // Para hoy
  await visita({
    proyecto: pry041, tecnico: r.jorge, tipo: 'VERIFICACION_TECNICA', dias: 0,
    objetivo: 'Verificar el funcionamiento de los aerogeneradores y del banco de baterías.',
    instrucciones: 'Coordinar el ingreso con la autoridad tradicional wayuu.',
  });
  await visita({
    proyecto: pry035, tecnico: r.luis, tipo: 'SEGUIMIENTO_OBRA', dias: 0, estado: 'EN_CURSO',
    objetivo: 'Revisar el avance de instalación de los sistemas solares individuales.',
    registro: {
      horaInicio: hora(0, 8, 15), latitud: -4.2153, longitud: -69.9406,
      asistentes: [
        { nombre: 'Luis Moreno', cargo: 'Apoyo a la supervisión', entidad: 'IPSE' },
        { nombre: 'Marta Cuéllar', cargo: 'Residente de obra', entidad: 'Contratista' },
      ],
      actividades: 'Recorrido por 12 viviendas beneficiarias de la comunidad.',
    },
  });

  // Próximas
  await visita({ proyecto: pry038, tecnico: r.andres, tipo: 'MANTENIMIENTO', dias: 2,
    objetivo: 'Mantenimiento preventivo del grupo electrógeno y del inversor.' });
  await visita({ proyecto: pry044, tecnico: r.jorge, tipo: 'SEGUIMIENTO_OBRA', dias: 5,
    objetivo: 'Verificar el avance de la casa de máquinas y la tubería de presión.',
    instrucciones: 'El acceso es fluvial desde Guapi; confirmar la lancha con un día de anticipación.' });
  await visita({ proyecto: r.pry022, tecnico: r.luis, tipo: 'VERIFICACION_TECNICA', dias: 8,
    objetivo: 'Medir el consumo de combustible y las horas de operación de la planta.' });
  await visita({ proyecto: pry050, tecnico: r.andres, tipo: 'SEGUIMIENTO_OBRA', dias: 12,
    objetivo: 'Socializar el proyecto con la comunidad y verificar los predios.' });
  await visita({ proyecto: pry041, tecnico: r.luis, tipo: 'CIERRE', dias: 20,
    objetivo: 'Recibir a satisfacción las obras y firmar el acta de cierre.' });

  // Atrasada: programada, la fecha ya pasó y nunca se inició
  await visita({ proyecto: pry041, tecnico: r.andres, tipo: 'MANTENIMIENTO', dias: -4,
    objetivo: 'Revisar el estado de las palas del aerogenerador 2.' });

  // Registradas (esperan revisión del coordinador)
  const v1 = await visita({
    proyecto: r.pry009, tecnico: r.jorge, tipo: 'MANTENIMIENTO', dias: -3, estado: 'REGISTRADA',
    objetivo: 'Revisar el banco de baterías y el tablero de control de la minirred.',
    registro: completo(-3, {
      latitud: 1.2536, longitud: -70.2346, avanceObservado: 90, estadoGeneral: 'CON_NOVEDADES',
      asistentes: [
        { nombre: 'Jorge Rojas', cargo: 'Apoyo a la supervisión', entidad: 'IPSE' },
        { nombre: 'Rubén Gómez', cargo: 'Operador de la minirred', entidad: 'Empresa prestadora' },
      ],
      actividades: 'Inspección del banco de baterías (48 celdas).\nRevisión del tablero de control y de las protecciones.\nMedición de voltajes por celda.',
      solucionesInstaladas: 1, solucionesVerificadas: 1,
      conclusion: 'La minirred opera, pero 4 celdas del banco de baterías están por debajo del voltaje nominal.',
      recomendaciones: 'Reemplazar las celdas defectuosas antes de fin de mes.',
    }),
  });
  const obs1 = await prisma.observacion.create({ data: {
    visitaId: v1.id, descripcion: 'Cuatro celdas del banco de baterías con bajo voltaje',
    categoria: 'EQUIPOS', importancia: 'ALTA', recomendacion: 'Reemplazar las celdas 12, 17, 31 y 40.',
  } });
  await prisma.compromiso.create({ data: {
    visitaId: v1.id, observacionId: obs1.id, accion: 'Reemplazar celdas defectuosas del banco de baterías',
    responsable: 'Empresa prestadora', fechaLimite: dia(10),
  } });

  const v2 = await visita({
    proyecto: r.pry014, tecnico: r.luis, tipo: 'SEGUIMIENTO_OBRA', dias: -6, estado: 'REGISTRADA',
    objetivo: 'Verificar el avance de instalación de paneles en las viviendas.',
    registro: completo(-6, {
      latitud: 5.7106, longitud: -77.2706, avanceObservado: 75, estadoGeneral: 'SIN_NOVEDADES',
      identificacionEtnica: 'Afrodescendiente',
      asistentes: [
        { nombre: 'Luis Moreno', cargo: 'Apoyo a la supervisión', entidad: 'IPSE' },
        { nombre: 'Yesenia Palacios', cargo: 'Interventora', entidad: 'Interventoría' },
        { nombre: 'Carlos Mosquera', cargo: 'Representante legal', entidad: 'Consejo comunitario' },
      ],
      actividades: 'Muestreo aleatorio de viviendas con sistemas instalados.\nVerificación de la orientación de los paneles.',
      solucionesInstaladas: 85, solucionesVerificadas: 9,
      conclusion: 'El avance corresponde a lo planeado; las instalaciones cumplen las especificaciones.',
    }),
  });
  await prisma.observacion.create({ data: {
    visitaId: v2.id, descripcion: 'Dos viviendas sin el manual de buen uso',
    categoria: 'SOCIAL', importancia: 'BAJA', recomendacion: 'Entregar los manuales pendientes.',
  } });

  // Revisadas
  const v3 = await visita({
    proyecto: pry038, tecnico: r.andres, tipo: 'VERIFICACION_TECNICA', dias: -10, estado: 'REVISADA',
    objetivo: 'Verificar el funcionamiento de la minirred tras la ampliación.',
    registro: completo(-10, {
      latitud: 6.189, longitud: -67.486, avanceObservado: 100, estadoGeneral: 'SIN_NOVEDADES',
      asistentes: [{ nombre: 'Andrés Castro', cargo: 'Apoyo a la supervisión', entidad: 'IPSE' }],
      actividades: 'Pruebas de carga de la minirred y revisión de la nueva acometida.',
      conclusion: 'La ampliación funciona correctamente.', revisadaEn: hora(-8, 10),
    }),
  });
  const v4 = await visita({
    proyecto: pry035, tecnico: r.jorge, tipo: 'SEGUIMIENTO_OBRA', dias: -20, estado: 'REVISADA',
    objetivo: 'Revisar el inicio de obra y los materiales en bodega.',
    registro: completo(-20, {
      latitud: -4.215, longitud: -69.94, avanceObservado: 25, estadoGeneral: 'CON_NOVEDADES',
      identificacionEtnica: 'Indígena',
      asistentes: [
        { nombre: 'Jorge Rojas', cargo: 'Apoyo a la supervisión', entidad: 'IPSE' },
        { nombre: 'Hernán Yucuna', cargo: 'Curaca', entidad: 'Resguardo indígena' },
      ],
      actividades: 'Revisión de materiales en bodega.\nReunión con las autoridades del resguardo.',
      solucionesInstaladas: 40, solucionesVerificadas: 4,
      conclusion: 'La obra inició con retraso por la llegada tardía de los materiales.',
      recomendaciones: 'Ajustar el cronograma con el contratista.', revisadaEn: hora(-17, 9),
    }),
  });
  const obs4 = await prisma.observacion.create({ data: {
    visitaId: v4.id, descripcion: 'Retraso de tres semanas en la entrega de materiales',
    categoria: 'INFRAESTRUCTURA', importancia: 'MEDIA', estado: 'EN_SEGUIMIENTO',
  } });
  await prisma.compromiso.create({ data: {
    visitaId: v4.id, observacionId: obs4.id, accion: 'Presentar el cronograma ajustado',
    responsable: 'Contratista de obra', fechaLimite: dia(-5), // vencido (RN-07)
  } });
  await prisma.compromiso.create({ data: {
    visitaId: v3.id, accion: 'Enviar el informe de pruebas de carga',
    responsable: 'Operador local', fechaLimite: dia(-2), estado: 'CUMPLIDO',
  } });
  await visita({
    proyecto: pry047, tecnico: r.luis, tipo: 'SEGUIMIENTO_OBRA', dias: -35, estado: 'REVISADA',
    objetivo: 'Verificar las causas de la suspensión de la obra.',
    registro: completo(-35, {
      latitud: 2.571, longitud: -77.886, avanceObservado: 40, estadoGeneral: 'CRITICO',
      asistentes: [{ nombre: 'Luis Moreno', cargo: 'Apoyo a la supervisión', entidad: 'IPSE' }],
      ordenPublico: 'Se presentaron restricciones de movilidad en la zona rural.',
      actividades: 'Reunión con el contratista y la alcaldía sobre la suspensión.',
      conclusion: 'La obra se suspende hasta que mejoren las condiciones de acceso.', revisadaEn: hora(-33, 11),
    }),
  });
}
