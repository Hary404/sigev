import { useId, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { ArrowRight, Moon, Sun, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { IndicadorConexion } from '@/components/IndicadorConexion';
import { LogoSigev } from '@/components/LogoSigev';
import { COLOMBIA } from '@/lib/mapaColombia';
import { MensajeError } from '@/components/MensajeError';
import { useAuth } from '@/hooks/useAuth';
import { aplicarTema, type Tema } from '@/lib/tema';
import { cn } from '@/lib/utils';
import { RUTA_INICIO } from '@/types';

const CLAVE_CORREO = 'sigev.correoRecordado';

function correoRecordado(): string {
  try {
    return localStorage.getItem(CLAVE_CORREO) ?? '';
  } catch {
    return '';
  }
}

function recordarCorreo(correo: string | null) {
  try {
    if (correo) localStorage.setItem(CLAVE_CORREO, correo);
    else localStorage.removeItem(CLAVE_CORREO);
  } catch {
    // sin acceso al almacenamiento: simplemente no se recuerda
  }
}

// Logo de SIGEV con su nombre completo.
function Marca() {
  return (
    <div className="flex items-center gap-3">
      {/* Tamaño fijo: 64 px de alto, lo mismo que el bloque de texto */}
      <LogoSigev className="h-12 w-[38px] shrink-0 sm:h-16 sm:w-[51px]" />
      <div className="min-w-0">
        <p className="font-heading text-2xl leading-none font-extrabold tracking-wide text-sidebar sm:text-3xl dark:text-white">SIGEV</p>
        <p className="mt-1.5 text-xs leading-snug text-muted-foreground sm:whitespace-nowrap">
          Sistema de Información para la Gestión
          <br />
          de Evidencias y Visitas
        </p>
      </div>
    </div>
  );
}

// Selector de tema en forma de pastilla: sol (claro) y luna (oscuro).
function SelectorTema() {
  const [tema, setTema] = useState<Tema>(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'));
  const opciones: { valor: Tema; texto: string; Icono: LucideIcon }[] = [
    { valor: 'light', texto: 'Modo claro', Icono: Sun },
    { valor: 'dark', texto: 'Modo oscuro', Icono: Moon },
  ];
  return (
    <div role="group" aria-label="Tema" className="flex rounded-full border bg-card p-1 text-sm shadow-sm">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={tema === o.valor}
          aria-label={o.texto}
          title={o.texto}
          onClick={() => {
            aplicarTema(o.valor, true);
            setTema(o.valor);
          }}
          className={cn(
            'flex size-8 items-center justify-center rounded-full transition-colors sm:size-9',
            tema === o.valor
              ? 'bg-sidebar font-medium text-white dark:bg-solar dark:text-solar-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <o.Icono className="size-4" />
        </button>
      ))}
    </div>
  );
}


// Proyectos de referencia en Zonas No Interconectadas, unidos por la ruta de visitas.
const PUNTOS = [
  { x: 218.2, y: 34.0 }, // Uribia (La Guajira)
  { x: 77.4, y: 180.8 }, // Bahía Solano (Chocó)
  { x: 274.0, y: 317.4 }, // Mitú (Vaupés)
  { x: 337.4, y: 245.6 }, // Inírida (Guainía)
];

// Mapa de Colombia con curvas de nivel y la ruta punteada entre puntos de visita.
function MapaColombia() {
  const recorte = useId();
  const curvas = Array.from({ length: 34 }, (_, i) => i * 14);
  return (
    <svg viewBox="0 0 400 480" className="h-full max-h-[34rem] w-full" aria-hidden="true">
      <defs>
        <clipPath id={recorte}>
          <path d={COLOMBIA} />
        </clipPath>
      </defs>
      <path d={COLOMBIA} className="fill-white/5 stroke-white/30" strokeWidth={1.2} strokeLinejoin="round" />
      {/* Curvas de nivel, solo dentro del mapa */}
      <g clipPath={`url(#${recorte})`}>
        {curvas.map((y) => (
          <path
            key={y}
            d={`M-20 ${y} C 80 ${y - 26}, 160 ${y + 26}, 240 ${y} S 360 ${y - 26}, 420 ${y}`}
            className="fill-none stroke-white/10"
          />
        ))}
      </g>
      <polyline
        points={PUNTOS.map((p) => `${p.x},${p.y}`).join(' ')}
        className="fill-none stroke-solar"
        strokeWidth={1.5}
        strokeDasharray="5 6"
      />
      {PUNTOS.map((p) => (
        <g key={p.x}>
          <circle cx={p.x} cy={p.y} r={10} className="fill-white/20" />
          <circle cx={p.x} cy={p.y} r={4} className="fill-solar" />
        </g>
      ))}
    </svg>
  );
}

export function LoginPage() {
  const { usuario, iniciarSesion, avisoSesion } = useAuth();
  const navigate = useNavigate();
  const [correo, setCorreo] = useState(correoRecordado);
  const [recordar, setRecordar] = useState(() => correoRecordado() !== '');
  const [password, setPassword] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [ayudaClave, setAyudaClave] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Si ya hay sesión, se envía al usuario a su página inicial.
  if (usuario) {
    return <Navigate to={RUTA_INICIO[usuario.rol]} replace />;
  }

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      const usuarioIngresado = await iniciarSesion(correo, password);
      recordarCorreo(recordar ? correo.trim() : null);
      navigate(RUTA_INICIO[usuarioIngresado.rol], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible iniciar sesión');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex min-h-svh bg-background px-4 py-6 sm:px-8">
      <div className="m-auto grid min-h-[min(46rem,calc(100svh-3rem))] w-full max-w-6xl overflow-hidden rounded-3xl border bg-card shadow-sm lg:grid-cols-[1.1fr_1fr]">
        {/* Panel de presentación (solo en pantallas grandes) */}
        <aside className="relative hidden items-center justify-center overflow-hidden bg-sidebar p-12 lg:flex dark:bg-[oklch(0.25_0.035_208)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_55%_55%,oklch(1_0_0/0.07),transparent_65%)]"
          />
          <div className="relative w-full max-w-md">
            <MapaColombia />
          </div>
        </aside>

        {/* Formulario */}
        <main className="flex min-w-0 flex-col gap-10 p-5 sm:p-8">
          {/* Arriba: la marca a la izquierda; conexión y tema a la derecha */}
          <div className="flex items-start justify-between gap-3">
            <Marca />
            <div className="flex shrink-0 items-center gap-2">
              <IndicadorConexion />
              <SelectorTema />
            </div>
          </div>

          <div className="m-auto w-full max-w-md">
            <h2 className="font-heading text-3xl font-bold tracking-tight">Bienvenido a SIGEV</h2>

            {avisoSesion && (
              <p role="status" className="mt-6 rounded-lg border border-solar/50 bg-solar/10 p-3 text-sm">
                {avisoSesion}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void enviar();
              }}
              className="mt-8 grid gap-5"
            >
              <label className="grid gap-2 text-sm font-semibold">
                Correo electrónico
                <Input
                  type="email"
                  autoComplete="username"
                  placeholder="nombre@institucion.gov.co"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  className="h-12 bg-muted/40 px-4 text-base font-normal md:text-base"
                />
              </label>

              <label className="grid gap-2 text-sm font-semibold">
                Contraseña
                <span className="relative">
                  <Input
                    type={verPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Ingresa tu contraseña"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-12 bg-muted/40 pr-20 pl-4 text-base font-normal md:text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setVerPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 px-4 text-xs font-normal text-muted-foreground hover:text-foreground"
                  >
                    {verPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <label className="flex cursor-pointer items-center gap-2 text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={recordar}
                    onChange={(e) => setRecordar(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  Recordar correo
                </label>
                <button type="button" onClick={() => setAyudaClave((v) => !v)} className="text-primary hover:underline">
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
              {ayudaClave && (
                <p className="-mt-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
                  Pídele al administrador del sistema que te asigne una contraseña temporal.
                </p>
              )}

              {error && <MensajeError>{error}</MensajeError>}

              <Button type="submit" disabled={enviando} className="h-12 w-full justify-between px-5 text-base font-semibold">
                {enviando ? 'Ingresando…' : 'Iniciar sesión'}
                <ArrowRight />
              </Button>
            </form>

            <p className="mt-8 text-center text-sm text-muted-foreground">
              ¿Necesitas acceso?
              <br />
              Comunícate con el administrador del sistema.
            </p>
          </div>

          <p className="text-center text-xs text-muted-foreground">SIGEV · Prototipo académico</p>
        </main>
      </div>
    </div>
  );
}
