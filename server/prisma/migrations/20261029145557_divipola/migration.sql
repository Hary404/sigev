-- AlterTable
ALTER TABLE "proyectos" ADD COLUMN     "centroPoblado" TEXT,
ADD COLUMN     "codigoDivipola" TEXT;

-- CreateTable
CREATE TABLE "departamentos" (
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "departamentos_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "municipios" (
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "departamentoCodigo" TEXT NOT NULL,
    "latitud" DOUBLE PRECISION,
    "longitud" DOUBLE PRECISION,

    CONSTRAINT "municipios_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "centros_poblados" (
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" TEXT,
    "municipioCodigo" TEXT NOT NULL,
    "latitud" DOUBLE PRECISION,
    "longitud" DOUBLE PRECISION,

    CONSTRAINT "centros_poblados_pkey" PRIMARY KEY ("codigo")
);

-- CreateIndex
CREATE INDEX "municipios_departamentoCodigo_idx" ON "municipios"("departamentoCodigo");

-- CreateIndex
CREATE INDEX "centros_poblados_municipioCodigo_idx" ON "centros_poblados"("municipioCodigo");

-- AddForeignKey
ALTER TABLE "municipios" ADD CONSTRAINT "municipios_departamentoCodigo_fkey" FOREIGN KEY ("departamentoCodigo") REFERENCES "departamentos"("codigo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "centros_poblados" ADD CONSTRAINT "centros_poblados_municipioCodigo_fkey" FOREIGN KEY ("municipioCodigo") REFERENCES "municipios"("codigo") ON DELETE CASCADE ON UPDATE CASCADE;
