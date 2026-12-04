// Datos masivos de prueba: más técnicos, ~27 proyectos en Zonas No Interconectadas y ~300 visitas
// repartidas desde hace 3 meses hasta dentro de 4 meses (más densas desde la semana pasada hasta 6 semanas adelante), con observaciones, compromisos, seguimientos
// y bitácora de auditoría. Todo es simulado.
//
// Usa un generador "aleatorio" con semilla fija: cada vez que se corre el seed salen los mismos datos,
// pero con las fechas corridas al día de hoy.

import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../src/generated/prisma/client.js';

type Id = { id: string };
type EstadoVisita = 'PROGRAMADA' | 'EN_CURSO' | 'REGISTRADA' | 'REVISADA';
type TipoVisita = 'SEGUIMIENTO_OBRA' | 'MANTENIMIENTO' | 'VERIFICACION_TECNICA' | 'CIERRE';
type Categoria = 'EQUIPOS' | 'SEGURIDAD' | 'INFRAESTRUCTURA' | 'AMBIENTAL' | 'SOCIAL' | 'OTRA';
type EstadoProyecto = 'PLANIFICADO' | 'EN_EJECUCION' | 'SUSPENDIDO' | 'FINALIZADO';

// ---------- Azar reproducible ----------
function generador(semilla: number) {
  let a = semilla;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const azar = generador(2026);
const entero = (min: number, max: number) => min + Math.floor(azar() * (max - min + 1));
const uno = <T>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)];
const probable = (p: number) => azar() < p;

// ---------- Fechas (relativas a hoy en Colombia) ----------
function dia(dias: number): Date {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const fecha = new Date(`${hoy}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha;
}
const hora = (dias: number, h: number, m = 0) => new Date(dia(dias).getTime() + ((h + 5) * 60 + m) * 60_000);
const esFinDeSemana = (dias: number) => [0, 6].includes(dia(dias).getUTCDay());
const iso = (dias: number) => dia(dias).toISOString().slice(0, 10);
// Días sin visitas: Nochebuena, Navidad, fin de año y año nuevo.
const esFestivoFijo = (dias: number) => ['12-24', '12-25', '12-31', '01-01'].includes(iso(dias).slice(5));

// ---------- Catálogos ----------
const TECNICOS = [
  { nombre: 'Diana Paola Ruiz', correo: 'druiz@sigev.test', cc: '1.000.000.011', contrato: '104-2026' },
  { nombre: 'Camilo Andrés Herrera', correo: 'cherrera@sigev.test', cc: '1.000.000.012', contrato: '105-2026' },
  { nombre: 'Natalia Vargas Ospina', correo: 'nvargas@sigev.test', cc: '1.000.000.013', contrato: '106-2026' },
  { nombre: 'Sebastián Muñoz', correo: 'smunoz@sigev.test', cc: '1.000.000.014', contrato: '107-2026' },
  { nombre: 'Yuliana Mosquera', correo: 'ymosquera@sigev.test', cc: '1.000.000.015', contrato: '108-2026' },
  { nombre: 'Fredy Cuero Angulo', correo: 'fcuero@sigev.test', cc: '1.000.000.016', contrato: '109-2026' },
];

// Municipios de Zonas No Interconectadas (nombres como en la DIVIPOLA del DANE).
const LUGARES: [string, string, number, number][] = [
  ['Vaupés', 'Carurú', 1.012, -71.296],
  ['Vaupés', 'Taraira', -0.565, -69.635],
  ['Guainía', 'Barrancominas', 3.495, -69.809],
  ['Amazonas', 'Puerto Nariño', -3.77, -70.383],
  ['Amazonas', 'La Pedrera', -1.32, -69.58],
  ['Vichada', 'Cumaribo', 4.445, -69.794],
  ['Vichada', 'La Primavera', 5.49, -70.41],
  ['Vichada', 'Santa Rosalía', 5.13, -70.86],
  ['Guaviare', 'Miraflores', 1.337, -71.951],
  ['Guaviare', 'Calamar', 1.96, -72.653],
  ['Caquetá', 'Solano', 0.7, -75.25],
  ['Caquetá', 'Cartagena del Chairá', 1.333, -74.843],
  ['Putumayo', 'Puerto Leguízamo', -0.193, -74.782],
  ['Chocó', 'Juradó', 7.104, -77.762],
  ['Chocó', 'Bojayá', 6.559, -76.886],
  ['Chocó', 'Alto Baudó', 5.517, -76.974],
  ['Chocó', 'El Litoral del San Juan', 4.26, -77.36],
  ['Chocó', 'Riosucio', 7.44, -77.113],
  ['Cauca', 'López de Micay', 2.85, -77.25],
  ['Nariño', 'Mosquera', 2.507, -78.452],
  ['Nariño', 'El Charco', 2.477, -78.111],
  ['Nariño', 'Olaya Herrera', 2.347, -78.329],
  ['Nariño', 'Francisco Pizarro', 2.04, -78.66],
  ['La Guajira', 'Manaure', 11.775, -72.444],
  ['Archipiélago de San Andrés, Providencia y Santa Catalina', 'Providencia', 13.348, -81.374],
  ['Meta', 'Mapiripán', 2.891, -72.134],
  ['Antioquia', 'Vigía del Fuerte', 6.588, -76.896],
];

const TIPOS_PROYECTO = [
  'Minirred solar fotovoltaica',
  'Sistemas solares individuales',
  'Planta diésel con almacenamiento',
  'Microcentral hidroeléctrica',
  'Híbrido solar-diésel',
  'Repotenciación de planta diésel',
  'Minirred con baterías de litio',
  'Electrificación rural con paneles',
];

const OBJETIVOS: Record<TipoVisita, string[]> = {
  SEGUIMIENTO_OBRA: [
    'Verificar el avance de la instalación de los paneles y la estructura de soporte.',
    'Revisar el avance de obra civil de la caseta de equipos.',
    'Verificar el tendido de la red de baja tensión hasta las viviendas.',
    'Revisar el cumplimiento del cronograma de obra del contratista.',
  ],
  MANTENIMIENTO: [
    'Verificar el mantenimiento preventivo de la planta y el registro de horas de operación.',
    'Revisar la limpieza de paneles y el estado del banco de baterías.',
    'Verificar el cambio de filtros y aceite del grupo electrógeno.',
  ],
  VERIFICACION_TECNICA: [
    'Medir voltajes y corrientes en paneles, inversor y baterías.',
    'Verificar el sistema de puesta a tierra y las protecciones eléctricas.',
    'Comprobar la calidad del servicio en las viviendas beneficiarias.',
  ],
  CIERRE: [
    'Verificar el cumplimiento final de las obligaciones del contrato para el cierre.',
    'Revisar la entrega de la solución a la comunidad y la documentación final.',
  ],
};

const INSTRUCCIONES = [
  'Coordinar el ingreso con la junta de acción comunal.',
  'Tomar registro fotográfico antes y después de las pruebas.',
  'Solicitar al operador la bitácora de operación del último mes.',
  'Verificar las cantidades de obra frente al acta de avance.',
  'Llevar el formato de verificación de puesta a tierra.',
  null,
];

const OBSERVACIONES: [Categoria, string][] = [
  ['EQUIPOS', 'Celdas del banco de baterías con baja tensión.'],
  ['EQUIPOS', 'Inversor con alarmas de sobretemperatura en horas de la tarde.'],
  ['EQUIPOS', 'Controladores de carga sin rotular.'],
  ['SEGURIDAD', 'Falta señalización de riesgo eléctrico en la caseta.'],
  ['SEGURIDAD', 'Extintor vencido en el cuarto de máquinas.'],
  ['INFRAESTRUCTURA', 'Cerramiento perimetral incompleto.'],
  ['INFRAESTRUCTURA', 'Filtración de agua en la cubierta de la caseta de equipos.'],
  ['INFRAESTRUCTURA', 'Postes de la red con inclinación.'],
  ['AMBIENTAL', 'Residuos de obra sin disposición final.'],
  ['AMBIENTAL', 'Maleza sobre parte de los paneles.'],
  ['SOCIAL', 'La comunidad reporta cortes en horas de la noche.'],
  ['SOCIAL', 'Usuarios sin capacitación en el uso del sistema.'],
  ['OTRA', 'Falta el registro de mantenimiento del inversor.'],
];

const COMPROMISOS = [
  'Reemplazar los equipos defectuosos',
  'Instalar la señalización faltante',
  'Presentar el informe de pruebas de carga',
  'Completar el cerramiento perimetral',
  'Retirar los residuos de obra',
  'Capacitar a los usuarios en el uso del sistema',
  'Enviar la bitácora de operación actualizada',
  'Corregir la impermeabilización de la cubierta',
];
const RESPONSABLES = ['Contratista de obra', 'Operador local', 'Contratista de interventoría', 'Junta de acción comunal'];
const RESIDENTES = ['Rosa Palacios', 'Jhon Mosquera', 'Ana Cuesta', 'Pedro Tapias', 'Luz Marina Asprilla'];

const CONCLUSIONES: Record<'SIN_NOVEDADES' | 'CON_NOVEDADES' | 'CRITICO', string[]> = {
  SIN_NOVEDADES: [
    'El sistema opera con normalidad y cumple las especificaciones del contrato.',
    'La obra avanza según el cronograma; no se encontraron novedades.',
  ],
  CON_NOVEDADES: [
    'El sistema opera, pero hay novedades que el contratista debe corregir.',
    'La obra avanza con retrasos menores; se acordaron compromisos de corrección.',
  ],
  CRITICO: [
    'El servicio está interrumpido parcialmente; se requiere intervención urgente.',
    'Se encontraron fallas graves que ponen en riesgo la operación del sistema.',
  ],
};

const DEPENDENCIA = 'Subdirección de Contratos y Seguimiento';

export async function datosMasivos(
  prisma: PrismaClient,
  r: { passwordHash: string; admin: Id; coordinadora: Id; tecnicosBase: (Id & { nombre: string })[] },
) {
  console.log('Creando datos masivos de prueba…');

  // ---------- Usuarios ----------
  const coordinador2 = await prisma.usuario.create({
    data: {
      nombre: 'Carlos Mendoza Pérez', correo: 'cmendoza@sigev.test', passwordHash: r.passwordHash, rol: 'COORDINADOR',
      identificacion: '1.000.000.010', cargo: 'Profesional de seguimiento', dependencia: DEPENDENCIA,
    },
  });
  const nuevos = [];
  for (const t of TECNICOS) {
    nuevos.push(
      await prisma.usuario.create({
        data: {
          nombre: t.nombre, correo: t.correo, passwordHash: r.passwordHash, rol: 'TECNICO',
          identificacion: t.cc, cargo: `Contratista / ${t.contrato}`, dependencia: DEPENDENCIA,
        },
      }),
    );
  }
  // Casos para el administrador: una cuenta inactiva y una con contraseña temporal.
  await prisma.usuario.create({
    data: {
      nombre: 'Óscar Lozano', correo: 'olozano@sigev.test', passwordHash: r.passwordHash, rol: 'TECNICO', activo: false,
      identificacion: '1.000.000.017', cargo: 'Contratista / 089-2026', dependencia: DEPENDENCIA,
    },
  });
  await prisma.usuario.create({
    data: {
      nombre: 'Valentina Ríos', correo: 'vrios@sigev.test', passwordHash: r.passwordHash, rol: 'TECNICO', debeCambiarPassword: true,
      identificacion: '1.000.000.018', cargo: 'Contratista / 110-2026', dependencia: DEPENDENCIA,
    },
  });
  const tecnicos: (Id & { nombre: string })[] = [...r.tecnicosBase, ...nuevos];
  const coordinadores = [r.coordinadora, r.coordinadora, coordinador2]; // María programa la mayoría

  // ---------- Proyectos ----------
  const proyectos = LUGARES.map(([departamento, municipio, latitud, longitud], i) => {
    const estado: EstadoProyecto =
      i % 9 === 4 ? 'PLANIFICADO' : i % 11 === 7 ? 'SUSPENDIDO' : i % 13 === 12 ? 'FINALIZADO' : 'EN_EJECUCION';
    return {
      id: randomUUID(),
      codigo: `PRY-${String(56 + i * 3).padStart(3, '0')}`,
      nombre: municipio === 'Manaure' ? 'Parque híbrido eólico-solar' : uno(TIPOS_PROYECTO),
      departamento,
      municipio,
      latitud,
      longitud,
      estado,
      creadoEn: hora(-entero(100, 200), 9),
    };
  });
  await prisma.proyecto.createMany({ data: proyectos });
  const activos = proyectos.filter((p) => p.estado === 'EN_EJECUCION');

  // ---------- Visitas, observaciones, compromisos y bitácora ----------
  const visitas: Record<string, unknown>[] = [];
  const observaciones: Record<string, unknown>[] = [];
  const compromisos: Record<string, unknown>[] = [];
  const seguimientos: Record<string, unknown>[] = [];
  const auditoria: { creadoEn: Date; [k: string]: unknown }[] = [];
  let consecutivo = 101;

  for (let d = -90; d <= 120; d++) {
    if (esFinDeSemana(d) || esFestivoFijo(d)) continue;
    // Entre 1 y 2 visitas por día hábil; de 2 a 4 desde la semana pasada hasta dentro de 6 semanas.
    const cuantas = d >= -7 && d <= 42 ? entero(2, 4) : entero(1, 2);
    for (let k = 0; k < cuantas; k++) {
      const proyecto = uno(activos);
      const tecnico = uno(tecnicos);
      const coordinador = uno(coordinadores);
      const tipo = uno(['SEGUIMIENTO_OBRA', 'SEGUIMIENTO_OBRA', 'MANTENIMIENTO', 'VERIFICACION_TECNICA', 'CIERRE'] as const);

      // Estado según la fecha: el pasado casi siempre está revisado; el futuro, programado.
      let estado: EstadoVisita;
      if (d > 0) estado = 'PROGRAMADA';
      else if (d === 0) estado = probable(0.5) ? 'EN_CURSO' : 'PROGRAMADA';
      else if (d >= -3) estado = uno(['REGISTRADA', 'REGISTRADA', 'EN_CURSO', 'REVISADA'] as const);
      else if (d >= -20) estado = probable(0.08) ? 'PROGRAMADA' : probable(0.3) ? 'REGISTRADA' : 'REVISADA'; // algunas atrasadas
      else estado = probable(0.05) ? 'REGISTRADA' : 'REVISADA';

      const id = randomUUID();
      // Las visitas futuras se programaron en los últimos días (nunca con fecha de creación futura).
      const creadoEn = d > 0 ? hora(-entero(1, 20), entero(8, 17), entero(0, 59)) : hora(d - entero(4, 15), entero(8, 17), entero(0, 59));
      const visita: Record<string, unknown> = {
        id,
        codigo: `VIS-2026-${String(consecutivo++).padStart(3, '0')}`,
        proyectoId: proyecto.id,
        tecnicoId: tecnico.id,
        coordinadorId: coordinador.id,
        tipo,
        objetivo: uno(OBJETIVOS[tipo]),
        instrucciones: uno(INSTRUCCIONES),
        fechaProgramada: dia(d),
        estado,
        creadoEn,
      };
      auditoria.push({ usuarioId: coordinador.id, accion: 'VISITA_PROGRAMADA', entidad: 'Visita', entidadId: id, detalle: `Fecha ${iso(d)}`, ip: '::1', creadoEn });
      // Algunas futuras fueron reprogramadas hace poco.
      if (estado === 'PROGRAMADA' && d > 0 && probable(0.2)) {
        auditoria.push({ usuarioId: coordinador.id, accion: 'VISITA_REPROGRAMADA', entidad: 'Visita', entidadId: id, detalle: `Fecha ${iso(d)}`, ip: '::1', creadoEn: hora(-entero(0, 6), entero(8, 17)) });
      }

      if (estado === 'EN_CURSO') {
        Object.assign(visita, { horaInicio: hora(d, entero(7, 10), entero(0, 59)), latitud: proyecto.latitud, longitud: proyecto.longitud });
      }

      if (estado === 'REGISTRADA' || estado === 'REVISADA') {
        const estadoGeneral = uno(['SIN_NOVEDADES', 'SIN_NOVEDADES', 'CON_NOVEDADES', 'CON_NOVEDADES', 'CRITICO'] as const);
        const instaladas = entero(20, 120);
        const horaFin = hora(d, entero(13, 17), entero(0, 59));
        Object.assign(visita, {
          horaInicio: hora(d, entero(7, 9), entero(0, 59)),
          horaFin,
          latitud: proyecto.latitud + (azar() - 0.5) / 100,
          longitud: proyecto.longitud + (azar() - 0.5) / 100,
          avanceObservado: tipo === 'CIERRE' ? 100 : entero(30, 95),
          estadoGeneral,
          conclusion: uno(CONCLUSIONES[estadoGeneral]),
          recomendaciones: estadoGeneral === 'SIN_NOVEDADES' ? null : 'Hacer seguimiento a los compromisos en la próxima visita.',
          asistentes: [
            { nombre: tecnico.nombre, cargo: 'Apoyo a la supervisión', entidad: 'IPSE' },
            { nombre: uno(RESIDENTES), cargo: 'Residente de obra', entidad: 'Contratista' },
          ],
          actividades: 'Recorrido por la obra, mediciones eléctricas y reunión con el contratista y la comunidad.',
          verificaciones: ['Materiales según especificaciones técnicas del contrato', 'Medición de voltajes de paneles, baterías y tomacorrientes'],
          equiposUtilizados: 'Multímetro, pinza amperimétrica, cámara del celular',
          identificacionEtnica: uno(['N/A', 'N/A', 'Comunidad afrodescendiente', 'Resguardo indígena']),
          situacionEncontrada: estadoGeneral === 'SIN_NOVEDADES' ? 'Normal.' : 'Se encontraron novedades técnicas.',
          ordenPublico: 'No se presentaron problemas de orden público.',
          solucionesInstaladas: instaladas,
          solucionesVerificadas: Math.min(instaladas, entero(5, 25)),
        });
        auditoria.push({ usuarioId: tecnico.id, accion: 'VISITA_FINALIZADA', entidad: 'Visita', entidadId: id, ip: '::1', creadoEn: horaFin });
        if (estado === 'REVISADA') {
          // Nunca después de este momento.
          const revisadaEn = new Date(Math.min(hora(Math.min(d + entero(1, 4), 0), entero(8, 17), entero(0, 59)).getTime(), Date.now() - 3_600_000));
          visita.revisadaEn = revisadaEn;
          auditoria.push({ usuarioId: coordinador.id, accion: 'VISITA_REVISADA', entidad: 'Visita', entidadId: id, ip: '::1', creadoEn: revisadaEn });
        }

        // Observaciones y compromisos según cómo se encontró el sistema.
        const nObs = estadoGeneral === 'SIN_NOVEDADES' ? entero(0, 1) : estadoGeneral === 'CON_NOVEDADES' ? entero(1, 2) : entero(2, 3);
        for (let o = 0; o < nObs; o++) {
          const [categoria, descripcion] = uno(OBSERVACIONES);
          const obsId = randomUUID();
          const antigua = d < -25;
          observaciones.push({
            id: obsId,
            visitaId: id,
            categoria,
            descripcion,
            importancia: estadoGeneral === 'CRITICO' ? uno(['ALTA', 'ALTA', 'MEDIA'] as const) : uno(['BAJA', 'MEDIA', 'MEDIA', 'ALTA'] as const),
            recomendacion: 'Corregir antes de la próxima visita.',
            estado: antigua ? uno(['CERRADA', 'CERRADA', 'EN_SEGUIMIENTO'] as const) : uno(['ABIERTA', 'ABIERTA', 'EN_SEGUIMIENTO'] as const),
            creadoEn: hora(d, 11, entero(0, 59)),
          });
          if (probable(0.7)) {
            const limite = d + entero(7, 30);
            const compId = randomUUID();
            const estadoComp =
              d < -45
                ? 'CUMPLIDO'
                : limite < 0
                  ? uno(['CUMPLIDO', 'CUMPLIDO', 'CUMPLIDO', 'CUMPLIDO', 'PENDIENTE', 'EN_PROGRESO'] as const) // unos pocos quedan vencidos
                  : uno(['PENDIENTE', 'PENDIENTE', 'EN_PROGRESO'] as const);
            compromisos.push({
              id: compId,
              visitaId: id,
              observacionId: obsId,
              accion: uno(COMPROMISOS),
              responsable: uno(RESPONSABLES),
              fechaLimite: dia(limite),
              estado: estadoComp,
              creadoEn: hora(d, 12),
            });
            if (estadoComp !== 'PENDIENTE' && estado === 'REVISADA') {
              const fecha = hora(Math.min(limite, -1), entero(8, 17));
              seguimientos.push({
                compromisoId: compId,
                usuarioId: coordinador.id,
                estadoAnterior: 'PENDIENTE',
                estadoNuevo: estadoComp,
                nota: estadoComp === 'CUMPLIDO' ? 'El contratista envió soporte del cumplimiento.' : 'El contratista inició las correcciones.',
                fecha,
              });
              auditoria.push({ usuarioId: coordinador.id, accion: 'COMPROMISO_SEGUIMIENTO', entidad: 'Compromiso', entidadId: compId, ip: '::1', creadoEn: fecha });
            }
          }
        }
      }
      visitas.push(visita);
    }
  }

  // ---------- Bitácora: inicios de sesión de los últimos 30 días ----------
  const todos: Id[] = [r.admin, r.coordinadora, coordinador2, ...tecnicos];
  for (let d = -30; d <= 0; d++) {
    if (esFinDeSemana(d)) continue;
    for (const u of todos) {
      if (probable(0.45)) {
        auditoria.push({ usuarioId: u.id, accion: 'LOGIN', entidad: 'Usuario', ip: '::1', creadoEn: hora(d, entero(6, 18), entero(0, 59)) });
      }
    }
    if (probable(0.25)) {
      auditoria.push({ usuarioId: uno(tecnicos).id, accion: 'LOGIN_FALLIDO', entidad: 'Usuario', detalle: 'Intento 1 de 5', ip: '::1', creadoEn: hora(d, entero(6, 20), entero(0, 59)) });
    }
  }
  // Solo eventos que ya pasaron.
  const ahora = Date.now();
  const bitacora = auditoria.filter((e) => e.creadoEn.getTime() <= ahora);

  await prisma.visita.createMany({ data: visitas as never });
  await prisma.observacion.createMany({ data: observaciones as never });
  await prisma.compromiso.createMany({ data: compromisos as never });
  await prisma.seguimiento.createMany({ data: seguimientos as never });
  await prisma.auditoria.createMany({ data: bitacora as never });

  console.log(
    `   + 9 usuarios, ${proyectos.length} proyectos, ${visitas.length} visitas, ${observaciones.length} observaciones, ` +
      `${compromisos.length} compromisos, ${seguimientos.length} seguimientos y ${bitacora.length} eventos de auditoría.`,
  );
}
