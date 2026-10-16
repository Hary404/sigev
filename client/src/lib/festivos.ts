// Días hábiles en Colombia, para calcular la fecha límite de legalización del informe de comisión
// (3 días hábiles después de terminada la comisión, según el formato IPSE-TH-F74).
//
// Festivos según la Ley 51 de 1983 ("Ley Emiliani"): algunos son fijos, otros se pasan al lunes
// siguiente y otros dependen de la fecha de la Pascua.

// "AAAA-MM-DD" de una fecha UTC.
const aTexto = (fecha: Date) => fecha.toISOString().slice(0, 10);
const crear = (anio: number, mes: number, dia: number) => new Date(Date.UTC(anio, mes - 1, dia));
const sumarDias = (fecha: Date, dias: number) => new Date(fecha.getTime() + dias * 86_400_000);

// Si no cae en lunes, se pasa al lunes siguiente.
const lunesSiguiente = (fecha: Date) => sumarDias(fecha, (8 - fecha.getUTCDay()) % 7);

// Domingo de Pascua (algoritmo de Meeus/Jones/Butcher).
function pascua(anio: number): Date {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return crear(anio, mes, dia);
}

const cache = new Map<number, Set<string>>();

// Festivos de Colombia de un año, como textos "AAAA-MM-DD".
export function festivosColombia(anio: number): Set<string> {
  const guardados = cache.get(anio);
  if (guardados) return guardados;

  const p = pascua(anio);
  const fechas = [
    // Fijos
    crear(anio, 1, 1), // Año Nuevo
    crear(anio, 5, 1), // Día del Trabajo
    crear(anio, 7, 20), // Independencia
    crear(anio, 8, 7), // Batalla de Boyacá
    crear(anio, 12, 8), // Inmaculada Concepción
    crear(anio, 12, 25), // Navidad
    // Se pasan al lunes siguiente
    ...[
      [1, 6], // Reyes Magos
      [3, 19], // San José
      [6, 29], // San Pedro y San Pablo
      [8, 15], // Asunción de la Virgen
      [10, 12], // Día de la Raza
      [11, 1], // Todos los Santos
      [11, 11], // Independencia de Cartagena
    ].map(([mes, dia]) => lunesSiguiente(crear(anio, mes!, dia!))),
    // Dependen de la Pascua
    sumarDias(p, -3), // Jueves Santo
    sumarDias(p, -2), // Viernes Santo
    sumarDias(p, 43), // Ascensión del Señor (lunes)
    sumarDias(p, 64), // Corpus Christi (lunes)
    sumarDias(p, 71), // Sagrado Corazón (lunes)
  ];
  const festivos = new Set(fechas.map(aTexto));
  cache.set(anio, festivos);
  return festivos;
}

export function esDiaHabil(fechaTexto: string): boolean {
  const fecha = new Date(`${fechaTexto}T00:00:00Z`);
  const dia = fecha.getUTCDay();
  return dia !== 0 && dia !== 6 && !festivosColombia(fecha.getUTCFullYear()).has(fechaTexto);
}

// "2026-10-16" + 3 días hábiles → "2026-10-21" (salta fines de semana y festivos).
export function sumarDiasHabiles(fechaTexto: string, dias: number): string {
  let fecha = new Date(`${fechaTexto}T00:00:00Z`);
  let contados = 0;
  while (contados < dias) {
    fecha = sumarDias(fecha, 1);
    if (esDiaHabil(aTexto(fecha))) contados++;
  }
  return aTexto(fecha);
}

// Fecha (AAAA-MM-DD) en Colombia de una fecha y hora completa.
export function fechaColombia(isoFechaHora: string): string {
  return new Date(isoFechaHora).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
}

// Fecha límite para legalizar el informe: 3 días hábiles después de terminada la visita.
export function fechaLegalizacion(horaFin: string | null): string | null {
  return horaFin ? sumarDiasHabiles(fechaColombia(horaFin), 3) : null;
}
