import { prisma } from '../lib/prisma.js';
import { HttpError } from '../middlewares/error.middleware.js';

// Busca una visita del técnico que hizo la petición; otro técnico recibe 404 (RN-02).
export async function visitaPropia(id: string, tecnicoId: string) {
  const visita = await prisma.visita.findFirst({ where: { id, tecnicoId } });
  if (!visita) {
    throw new HttpError(404, 'Visita no encontrada');
  }
  return visita;
}

// Solo se puede registrar información en una visita que está en curso.
export function exigirEnCurso(estado: string) {
  if (estado !== 'EN_CURSO') {
    throw new HttpError(409, 'Solo se puede registrar información en una visita en curso');
  }
}
