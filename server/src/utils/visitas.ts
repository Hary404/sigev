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

// Hora en que el técnico hizo algo en el dispositivo (puede llegar horas después si estaba sin conexión).
// Si no llega, o viene "del futuro" por un reloj mal configurado, se usa la hora del servidor.
export function horaDelDispositivo(texto?: string): Date {
  const ahora = new Date();
  if (!texto) return ahora;
  const hora = new Date(texto);
  const margen = 5 * 60 * 1000; // 5 minutos de tolerancia
  return hora.getTime() > ahora.getTime() + margen ? ahora : hora;
}