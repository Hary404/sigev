// "2026-10-20T00:00:00.000Z" → "20/10/2026".
// Se toma solo la parte de la fecha para evitar que la zona horaria la corra un día.
export function formatoFecha(iso: string): string {
  const [anio, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

// Fecha de hoy en el computador del usuario, en formato AAAA-MM-DD.
export function hoyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// Convierte "2026-10-20…" en una fecha local (sin corrimientos por la zona horaria).
function aFechaLocal(iso: string): Date {
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number);
  return new Date(anio!, mes! - 1, dia!);
}

// "2026-10-20" → "martes, 20 de octubre de 2026"
export function fechaLarga(iso: string): string {
  return aFechaLocal(iso).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

// "2026-10-20" → { dia: "20", mes: "oct", diaSemana: "mar" } para el calendario de las tarjetas.
export function partesFecha(iso: string) {
  const fecha = aFechaLocal(iso);
  const corto = (opciones: Intl.DateTimeFormatOptions) =>
    fecha.toLocaleDateString('es-CO', opciones).replace('.', '');
  return { dia: String(fecha.getDate()), mes: corto({ month: 'short' }), diaSemana: corto({ weekday: 'short' }) };
}

// Días que faltan (positivo) o que pasaron (negativo) desde hoy hasta la fecha.
export function diasDesdeHoy(iso: string): number {
  return Math.round((aFechaLocal(iso).getTime() - aFechaLocal(hoyLocal()).getTime()) / 86_400_000);
}

// 0 → "Hoy", 1 → "Mañana", 3 → "En 3 días", -2 → "Hace 2 días"
export function cuandoRelativo(iso: string): string {
  const dias = diasDesdeHoy(iso);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  if (dias === -1) return 'Ayer';
  return dias > 0 ? `En ${dias} días` : `Hace ${-dias} días`;
}

// Fecha y hora completas (ej. hora de inicio de la visita) → "1:40 p. m."
export function horaCorta(isoFechaHora: string): string {
  return new Date(isoFechaHora).toLocaleTimeString('es-CO', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  });
}

// Fecha y hora de captura de una foto: "2026-10-07T14:05:00Z" → "7 oct 2026, 9:05 a. m."
export function fechaHoraCaptura(iso: string): string {
  return new Date(iso).toLocaleString('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  });
}
