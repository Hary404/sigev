// "hace 5 min", "hace 3 h", "ayer", "hace 4 días"… para fechas pasadas.
export function haceCuanto(iso: string | null | undefined): string {
  if (!iso) return 'Nunca';
  const minutos = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutos < 1) return 'Hace un momento';
  if (minutos < 60) return `Hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `Hace ${horas} h`;
  const dias = Math.round(horas / 24);
  if (dias === 1) return 'Ayer';
  if (dias < 30) return `Hace ${dias} días`;
  const meses = Math.round(dias / 30);
  return meses === 1 ? 'Hace 1 mes' : `Hace ${meses} meses`;
}

// Fecha y hora completas en Colombia, para el texto emergente y los reportes.
export const fechaHoraCompleta = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' })
    : '';

// true si la fecha no existe o es más antigua que los días indicados.
export const sinUsoDesde = (iso: string | null | undefined, dias: number) =>
  !iso || Date.now() - new Date(iso).getTime() > dias * 86_400_000;

// true si la fecha cae dentro de los últimos "dias" días.
export const dentroDeUltimos = (iso: string, dias: number) => Date.now() - new Date(iso).getTime() <= dias * 86_400_000;

// Día AAAA-MM-DD en hora de Colombia.
export const diaColombia = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

// Saludo según la hora de Colombia.
export function saludo(): string {
  const hora = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Bogota' }));
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}
