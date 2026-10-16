-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "cargo" TEXT,
ADD COLUMN     "dependencia" TEXT,
ADD COLUMN     "identificacion" TEXT;

-- AlterTable
ALTER TABLE "visitas" ADD COLUMN     "actividades" TEXT,
ADD COLUMN     "asistentes" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "equiposUtilizados" TEXT,
ADD COLUMN     "identificacionEtnica" TEXT,
ADD COLUMN     "ordenPublico" TEXT,
ADD COLUMN     "recomendaciones" TEXT,
ADD COLUMN     "situacionEncontrada" TEXT,
ADD COLUMN     "solucionesInstaladas" INTEGER,
ADD COLUMN     "solucionesVerificadas" INTEGER,
ADD COLUMN     "verificaciones" TEXT[] DEFAULT ARRAY[]::TEXT[];
