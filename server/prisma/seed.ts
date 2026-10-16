import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

dotenv.config({ quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

// Contraseña común para todos los usuarios de prueba (solo entorno de desarrollo).
const CLAVE_DEMO = 'Sigev2026*';

async function main() {
  console.log('Limpiando datos anteriores...');
  // Se borra en orden inverso a las dependencias entre tablas.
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

  await prisma.usuario.create({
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
  await prisma.usuario.create({
    data: { nombre: 'Andrés Castro', correo: 'acastro@sigev.test', passwordHash, rol: 'TECNICO' },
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
  await prisma.proyecto.create({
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

  console.log('\nDatos simulados creados.');
  console.log(`   Usuarios de prueba (contraseña para todos: ${CLAVE_DEMO}):`);
  console.log('   - admin@sigev.test        (Administrador)');
  console.log('   - coordinador@sigev.test  (Coordinador)');
  console.log('   - lmoreno@sigev.test      (Técnico)');
  console.log('   - jrojas@sigev.test       (Técnico)');
  console.log('   - acastro@sigev.test      (Técnico)');
}

main()
  .catch((error) => {
    console.error('Error al crear los datos simulados:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });