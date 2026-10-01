-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMINISTRADOR', 'COORDINADOR', 'TECNICO');

-- CreateEnum
CREATE TYPE "EstadoProyecto" AS ENUM ('PLANIFICADO', 'EN_EJECUCION', 'SUSPENDIDO', 'FINALIZADO');

-- CreateEnum
CREATE TYPE "TipoVisita" AS ENUM ('SEGUIMIENTO_OBRA', 'MANTENIMIENTO', 'VERIFICACION_TECNICA', 'CIERRE');

-- CreateEnum
CREATE TYPE "EstadoVisita" AS ENUM ('PROGRAMADA', 'EN_CURSO', 'PENDIENTE_SINCRONIZACION', 'REGISTRADA', 'REVISADA');

-- CreateEnum
CREATE TYPE "EstadoGeneral" AS ENUM ('SIN_NOVEDADES', 'CON_NOVEDADES', 'CRITICO');

-- CreateEnum
CREATE TYPE "CategoriaObservacion" AS ENUM ('EQUIPOS', 'SEGURIDAD', 'INFRAESTRUCTURA', 'AMBIENTAL', 'SOCIAL', 'OTRA');

-- CreateEnum
CREATE TYPE "Importancia" AS ENUM ('BAJA', 'MEDIA', 'ALTA');

-- CreateEnum
CREATE TYPE "EstadoObservacion" AS ENUM ('ABIERTA', 'EN_SEGUIMIENTO', 'CERRADA');

-- CreateEnum
CREATE TYPE "EstadoCompromiso" AS ENUM ('PENDIENTE', 'EN_PROGRESO', 'CUMPLIDO');

-- CreateEnum
CREATE TYPE "TipoOperacion" AS ENUM ('CREAR', 'ACTUALIZAR');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proyectos" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "departamento" TEXT NOT NULL,
    "municipio" TEXT NOT NULL,
    "latitud" DOUBLE PRECISION,
    "longitud" DOUBLE PRECISION,
    "estado" "EstadoProyecto" NOT NULL DEFAULT 'EN_EJECUCION',
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "proyectos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitas" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "proyectoId" UUID NOT NULL,
    "tecnicoId" UUID NOT NULL,
    "coordinadorId" UUID NOT NULL,
    "tipo" "TipoVisita" NOT NULL,
    "objetivo" TEXT NOT NULL,
    "instrucciones" TEXT,
    "fechaProgramada" DATE NOT NULL,
    "horaInicio" TIMESTAMP(3),
    "horaFin" TIMESTAMP(3),
    "latitud" DOUBLE PRECISION,
    "longitud" DOUBLE PRECISION,
    "participantes" TEXT,
    "avanceObservado" INTEGER,
    "estadoGeneral" "EstadoGeneral",
    "conclusion" TEXT,
    "estado" "EstadoVisita" NOT NULL DEFAULT 'PROGRAMADA',
    "revisadaEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "visitas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "observaciones" (
    "id" UUID NOT NULL,
    "visitaId" UUID NOT NULL,
    "descripcion" TEXT NOT NULL,
    "categoria" "CategoriaObservacion" NOT NULL,
    "importancia" "Importancia" NOT NULL,
    "recomendacion" TEXT,
    "estado" "EstadoObservacion" NOT NULL DEFAULT 'ABIERTA',
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "observaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidencias" (
    "id" UUID NOT NULL,
    "visitaId" UUID NOT NULL,
    "observacionId" UUID,
    "rutaArchivo" TEXT NOT NULL,
    "tipoMime" TEXT NOT NULL,
    "tamanoBytes" INTEGER NOT NULL,
    "descripcion" TEXT,
    "fechaCaptura" TIMESTAMP(3) NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidencias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compromisos" (
    "id" UUID NOT NULL,
    "visitaId" UUID NOT NULL,
    "observacionId" UUID,
    "accion" TEXT NOT NULL,
    "responsable" TEXT NOT NULL,
    "fechaLimite" DATE NOT NULL,
    "estado" "EstadoCompromiso" NOT NULL DEFAULT 'PENDIENTE',
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compromisos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seguimientos" (
    "id" UUID NOT NULL,
    "compromisoId" UUID NOT NULL,
    "usuarioId" UUID NOT NULL,
    "estadoAnterior" "EstadoCompromiso" NOT NULL,
    "estadoNuevo" "EstadoCompromiso" NOT NULL,
    "nota" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seguimientos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "operaciones_sync" (
    "operacionId" UUID NOT NULL,
    "usuarioId" UUID NOT NULL,
    "entidad" TEXT NOT NULL,
    "tipoOperacion" "TipoOperacion" NOT NULL,
    "recibidaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "operaciones_sync_pkey" PRIMARY KEY ("operacionId")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_correo_key" ON "usuarios"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "proyectos_codigo_key" ON "proyectos"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "visitas_codigo_key" ON "visitas"("codigo");

-- CreateIndex
CREATE INDEX "visitas_proyectoId_idx" ON "visitas"("proyectoId");

-- CreateIndex
CREATE INDEX "visitas_tecnicoId_idx" ON "visitas"("tecnicoId");

-- CreateIndex
CREATE INDEX "visitas_estado_fechaProgramada_idx" ON "visitas"("estado", "fechaProgramada");

-- CreateIndex
CREATE INDEX "observaciones_visitaId_idx" ON "observaciones"("visitaId");

-- CreateIndex
CREATE INDEX "evidencias_visitaId_idx" ON "evidencias"("visitaId");

-- CreateIndex
CREATE INDEX "compromisos_visitaId_idx" ON "compromisos"("visitaId");

-- CreateIndex
CREATE INDEX "compromisos_estado_fechaLimite_idx" ON "compromisos"("estado", "fechaLimite");

-- CreateIndex
CREATE INDEX "seguimientos_compromisoId_idx" ON "seguimientos"("compromisoId");

-- AddForeignKey
ALTER TABLE "visitas" ADD CONSTRAINT "visitas_proyectoId_fkey" FOREIGN KEY ("proyectoId") REFERENCES "proyectos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitas" ADD CONSTRAINT "visitas_tecnicoId_fkey" FOREIGN KEY ("tecnicoId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitas" ADD CONSTRAINT "visitas_coordinadorId_fkey" FOREIGN KEY ("coordinadorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observaciones" ADD CONSTRAINT "observaciones_visitaId_fkey" FOREIGN KEY ("visitaId") REFERENCES "visitas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencias" ADD CONSTRAINT "evidencias_visitaId_fkey" FOREIGN KEY ("visitaId") REFERENCES "visitas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencias" ADD CONSTRAINT "evidencias_observacionId_fkey" FOREIGN KEY ("observacionId") REFERENCES "observaciones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compromisos" ADD CONSTRAINT "compromisos_visitaId_fkey" FOREIGN KEY ("visitaId") REFERENCES "visitas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compromisos" ADD CONSTRAINT "compromisos_observacionId_fkey" FOREIGN KEY ("observacionId") REFERENCES "observaciones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seguimientos" ADD CONSTRAINT "seguimientos_compromisoId_fkey" FOREIGN KEY ("compromisoId") REFERENCES "compromisos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seguimientos" ADD CONSTRAINT "seguimientos_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operaciones_sync" ADD CONSTRAINT "operaciones_sync_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
