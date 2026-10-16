// Logo de SIGEV: marcador de ubicación (la visita en campo) con un rayo (los proyectos de energía).
export function LogoSigev({ className }: { className?: string }) {
  return (
    <svg viewBox="9 3 46 58" className={className} aria-hidden="true">
      <path d="M32 4 C19 4 10 13.5 10 26 C10 42 32 60 32 60 C32 60 54 42 54 26 C54 13.5 45 4 32 4 Z" fill="#0f766e" />
      <path d="M34.5 13 L23.5 30.5 H31 L28.5 44 L41 25.5 H33.5 Z" fill="#f2a93b" />
    </svg>
  );
}
