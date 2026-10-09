import { useSyncExternalStore } from 'react';

// Avisa a React cada vez que el navegador gana o pierde la conexión.
function suscribir(avisar: () => void) {
  window.addEventListener('online', avisar);
  window.addEventListener('offline', avisar);
  return () => {
    window.removeEventListener('online', avisar);
    window.removeEventListener('offline', avisar);
  };
}

// true si el dispositivo tiene conexión. Se actualiza solo, sin recargar la página.
export function useEnLinea(): boolean {
  return useSyncExternalStore(suscribir, () => navigator.onLine, () => true);
}