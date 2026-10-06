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