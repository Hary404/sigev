export type Tema = 'light' | 'dark';

const CLAVE = 'sigev.tema';

// El tema guardado por el usuario o, si no eligió ninguno, el de su sistema operativo.
export function temaInicial(): Tema {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado === 'light' || guardado === 'dark') return guardado;
  } catch {
    // sin acceso a localStorage: se usa el del sistema
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Aplica el tema poniendo o quitando la clase "dark" en <html>.
export function aplicarTema(tema: Tema, guardar = false) {
  document.documentElement.classList.toggle('dark', tema === 'dark');
  if (guardar) {
    try {
      localStorage.setItem(CLAVE, tema);
    } catch {
      // no se pudo guardar; el tema igual queda aplicado en esta sesión
    }
  }
}