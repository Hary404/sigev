// Almacenamiento en el dispositivo con IndexedDB.

const NOMBRE_BD = 'sigev';
const VERSION_BD = 1;

// Lo que se guarda en la "bodega" de datos descargados: los datos y cuándo se descargaron.
interface Guardado<T> {
  datos: T;
  guardadoEn: string; // fecha y hora ISO
}

// Abre (o crea la primera vez) la base de datos del navegador.
function abrir(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(NOMBRE_BD, VERSION_BD);
    // Solo se ejecuta al crearla o al subir de versión: aquí se crean los "almacenes" (como tablas).
    peticion.onupgradeneeded = () => {
      const bd = peticion.result;
      if (!bd.objectStoreNames.contains('cache')) bd.createObjectStore('cache'); // datos descargados
      if (!bd.objectStoreNames.contains('cola')) bd.createObjectStore('cola', { keyPath: 'id' }); // registros por enviar (siguiente paso)
    };
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });
}

// Se abre una sola vez y se reutiliza.
let conexion: Promise<IDBDatabase> | null = null;
const bd = () => (conexion ??= abrir());

// IndexedDB avisa con eventos; esta función lo convierte en una promesa para poder usar await.
function esperar<T>(peticion: IDBRequest<T>): Promise<T> {
  return new Promise((resolver, rechazar) => {
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });
}

// Guarda una copia de los datos con la fecha de descarga.
export async function guardarEnCache(clave: string, datos: unknown): Promise<void> {
  const almacen = (await bd()).transaction('cache', 'readwrite').objectStore('cache');
  await esperar(almacen.put({ datos, guardadoEn: new Date().toISOString() }, clave));
}

// Lee una copia guardada, o null si nunca se descargó.
export async function leerDeCache<T>(clave: string): Promise<Guardado<T> | null> {
  const almacen = (await bd()).transaction('cache').objectStore('cache');
  const guardado = (await esperar(almacen.get(clave))) as Guardado<T> | undefined;
  return guardado ?? null;
}

// Borra los datos descargados (al cerrar sesión). La cola de registros pendientes NO se toca.
export async function vaciarCache(): Promise<void> {
  const almacen = (await bd()).transaction('cache', 'readwrite').objectStore('cache');
  await esperar(almacen.clear());
}