// Carga la DIVIPOLA (División Político-Administrativa de Colombia, DANE) en la base de datos.
//
//   npm run divipola                 → la descarga de datos.gov.co (necesita internet)
//   npm run divipola -- archivo.csv  → usa un CSV que ya descargaste a mano
//
// Fuente: "DIVIPOLA - Códigos cabeceras - Centros poblados" (datos abiertos, DANE)
// https://www.datos.gov.co/Mapas-Nacionales/DIVIPOLA-C-digos-cabeceras-Centros-poblados/xaxy-8nri
// Un solo archivo trae departamentos, municipios (sus cabeceras) y centros poblados con coordenadas.

import dotenv from 'dotenv';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

dotenv.config({ quiet: true });

const URL_CSV = 'https://www.datos.gov.co/api/views/xaxy-8nri/rows.csv?accessType=DOWNLOAD';
const COPIA_LOCAL = 'prisma/datos/divipola.csv';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

// ---------- CSV ----------

// Lee un CSV respetando comillas (los nombres pueden traer comas, ej. "BOGOTÁ, D.C.").
function leerCsv(texto: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let entreComillas = false;
  const limpio = texto.replace(/^﻿/, ''); // quita la marca BOM de Excel
  const separador = (limpio.split('\n', 1)[0].match(/;/g)?.length ?? 0) > (limpio.split('\n', 1)[0].match(/,/g)?.length ?? 0) ? ';' : ',';

  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    if (entreComillas) {
      if (c === '"' && limpio[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') entreComillas = false;
      else campo += c;
    } else if (c === '"') entreComillas = true;
    else if (c === separador) {
      fila.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpio[i + 1] === '\n') i++;
      fila.push(campo);
      if (fila.some((x) => x.trim() !== '')) filas.push(fila);
      fila = [];
      campo = '';
    } else campo += c;
  }
  fila.push(campo);
  if (fila.some((x) => x.trim() !== '')) filas.push(fila);
  return filas;
}

const normalizar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

// Encuentra cada columna por su nombre, aunque el DANE cambie mayúsculas, tildes o el orden.
function ubicarColumnas(encabezados: string[]) {
  const h = encabezados.map(normalizar);
  const buscar = (prueba: (x: string) => boolean) => h.findIndex(prueba);
  const esCodigo = (x: string) => x.startsWith('cod') || x.includes('codigo');
  const columnas = {
    codDep: buscar((x) => esCodigo(x) && x.includes('dep')),
    nomDep: buscar((x) => !esCodigo(x) && x.includes('dep')),
    codMun: buscar((x) => esCodigo(x) && x.includes('mun')),
    nomMun: buscar((x) => !esCodigo(x) && x.includes('mun') && !x.startsWith('tipo')),
    codCp: buscar((x) => esCodigo(x) && (x.includes('centro') || x.includes('cpob') || x.includes('poblado') || x.includes('cp'))),
    nomCp: buscar((x) => !esCodigo(x) && (x.includes('centro') || x.includes('cpob') || x.includes('poblado')) && !x.startsWith('tipo')),
    tipo: buscar((x) => x.startsWith('tipo') && !x.includes('mun')),
    lat: buscar((x) => x.includes('latitud') || x === 'lat'),
    lon: buscar((x) => x.includes('longitud') || x === 'lon' || x === 'lng'),
  };
  const faltan = (['codDep', 'nomDep', 'codMun', 'nomMun', 'codCp', 'nomCp'] as const).filter((k) => columnas[k] < 0);
  if (faltan.length) {
    throw new Error(
      `El archivo no tiene las columnas esperadas (${faltan.join(', ')}).\nColumnas encontradas: ${encabezados.join(' | ')}`,
    );
  }
  return columnas;
}

// "BAHÍA SOLANO (CIUDAD MUTIS)" → "Bahía Solano (Ciudad Mutis)"; "BOGOTÁ, D.C." → "Bogotá, D.C."
const MENORES = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'en', 'a']);
function nombrePropio(texto: string): string {
  return texto
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es-CO')
    .split(' ')
    .map((palabra, i) => {
      if (/^([a-z]\.)+[a-z]?\.?,?$/.test(palabra)) return palabra.toUpperCase(); // D.C.
      if (i > 0 && MENORES.has(palabra)) return palabra;
      return palabra.replace(/^(\(?)(\p{L})/u, (_, p: string, l: string) => p + l.toLocaleUpperCase('es-CO'));
    })
    .join(' ');
}

const aNumero = (t: string | undefined) => {
  if (!t) return null;
  const n = Number(t.trim().replace(',', '.'));
  return Number.isFinite(n) && n !== 0 ? n : null;
};
const soloDigitos = (t: string, largo: number) => t.replace(/\D/g, '').padStart(largo, '0');

// ---------- Programa ----------

async function obtenerCsv(): Promise<string> {
  const archivo = process.argv[2];
  if (archivo) {
    console.log(`Leyendo ${archivo}…`);
    return readFile(archivo, 'utf8');
  }
  console.log('Descargando la DIVIPOLA de datos.gov.co (puede tardar un minuto)…');
  const respuesta = await fetch(URL_CSV);
  if (!respuesta.ok) throw new Error(`datos.gov.co respondió ${respuesta.status}. Intenta más tarde o descarga el CSV a mano.`);
  const texto = await respuesta.text();
  await mkdir('prisma/datos', { recursive: true });
  await writeFile(COPIA_LOCAL, texto, 'utf8');
  console.log(`Copia guardada en ${COPIA_LOCAL} (sirve para volver a cargar sin internet).`);
  return texto;
}

async function main() {
  const filas = leerCsv(await obtenerCsv());
  const c = ubicarColumnas(filas[0]);

  const departamentos = new Map<string, string>();
  const municipios = new Map<string, { nombre: string; dep: string; lat: number | null; lon: number | null }>();
  const centros = new Map<string, { nombre: string; tipo: string | null; mun: string; lat: number | null; lon: number | null }>();

  for (const f of filas.slice(1)) {
    const dep = soloDigitos(f[c.codDep] ?? '', 2);
    const mun = soloDigitos(f[c.codMun] ?? '', 5);
    const cp = soloDigitos(f[c.codCp] ?? '', 8);
    if (!f[c.codCp]?.trim() || !f[c.nomCp]?.trim()) continue;
    const lat = c.lat >= 0 ? aNumero(f[c.lat]) : null;
    const lon = c.lon >= 0 ? aNumero(f[c.lon]) : null;
    const tipo = c.tipo >= 0 ? f[c.tipo]?.trim() || null : null;

    departamentos.set(dep, nombrePropio(f[c.nomDep]));
    if (!municipios.has(mun)) municipios.set(mun, { nombre: nombrePropio(f[c.nomMun]), dep, lat: null, lon: null });
    // La cabecera municipal termina en "000" (o su tipo lo dice): sus coordenadas son las del municipio.
    const esCabecera = cp.endsWith('000') || /cabecera|^cm$/i.test(tipo ?? '');
    if (esCabecera) {
      const m = municipios.get(mun)!;
      m.lat ??= lat;
      m.lon ??= lon;
    }
    centros.set(cp, {
      nombre: nombrePropio(f[c.nomCp]),
      tipo: esCabecera ? 'Cabecera municipal' : tipo ? nombrePropio(tipo.replace(/^CP\s*-?\s*/i, '')) : null,
      mun,
      lat,
      lon,
    });
  }

  if (municipios.size < 100) throw new Error(`Solo se leyeron ${municipios.size} municipios: el archivo parece incompleto.`);

  console.log('Guardando en la base de datos…');
  await prisma.$transaction(
    async (tx) => {
      await tx.centroPoblado.deleteMany();
      await tx.municipio.deleteMany();
      await tx.departamento.deleteMany();
      await tx.departamento.createMany({ data: [...departamentos].map(([codigo, nombre]) => ({ codigo, nombre })) });
      await tx.municipio.createMany({
        data: [...municipios].map(([codigo, m]) => ({
          codigo,
          nombre: m.nombre,
          departamentoCodigo: m.dep,
          latitud: m.lat,
          longitud: m.lon,
        })),
      });
      const lista = [...centros].map(([codigo, cp]) => ({
        codigo,
        nombre: cp.nombre,
        tipo: cp.tipo,
        municipioCodigo: cp.mun,
        latitud: cp.lat,
        longitud: cp.lon,
      }));
      for (let i = 0; i < lista.length; i += 2000) {
        await tx.centroPoblado.createMany({ data: lista.slice(i, i + 2000), skipDuplicates: true });
      }
    },
    { timeout: 120_000 },
  );

  console.log(
    `Listo: ${departamentos.size} departamentos, ${municipios.size} municipios y ${centros.size} centros poblados (incluye cabeceras).`,
  );
}

main()
  .catch((err) => {
    console.error('\nNo se pudo cargar la DIVIPOLA:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
