import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { IndicadorConexion } from '@/components/IndicadorConexion';
import { Campo } from '@/components/Campo';
import { MensajeError } from '@/components/MensajeError';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { RUTA_INICIO } from '@/types';

// Logo de SIGEV: cuadro ámbar con el rayo.
function Marca({ claro = false }: { claro?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-10 items-center justify-center rounded-xl bg-solar text-solar-foreground">
        <Zap className="size-5" />
      </div>
      <div className="leading-tight">
        <p className={`font-heading text-lg font-bold ${claro ? 'text-white' : ''}`}>SIGEV</p>
        <p className={`text-xs ${claro ? 'text-sidebar-foreground/70' : 'text-muted-foreground'}`}>Visitas técnicas ZNI</p>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { usuario, iniciarSesion, avisoSesion } = useAuth();
  const navigate = useNavigate();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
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
      navigate(RUTA_INICIO[usuarioIngresado.rol], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible iniciar sesión');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      {/* Panel de presentación (solo en pantallas grandes) */}
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
        {/* Motivo decorativo: un "sol" con anillos */}
        <div aria-hidden="true" className="pointer-events-none absolute -right-48 -bottom-48 size-140 rounded-full border border-solar/15" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-28 -bottom-28 size-100 rounded-full border border-solar/25" />
        <div aria-hidden="true" className="pointer-events-none absolute right-16 bottom-16 size-28 rounded-full bg-solar/90" />

        <Marca claro />

        <div className="relative max-w-lg">
          <h1 className="text-4xl leading-tight font-bold text-balance text-white">
            Visitas técnicas a las Zonas No Interconectadas, de la programación al seguimiento.
          </h1>
          <p className="mt-4 text-sidebar-foreground/80">
            Programa visitas, registra en campo lo observado —incluso sin conexión— y haz seguimiento a los compromisos.
          </p>
        </div>

        <p className="relative text-xs text-sidebar-foreground/60">Prototipo académico · datos simulados</p>
      </aside>

      {/* Formulario */}
      <main className="relative flex flex-col items-center justify-center gap-8 p-6">
        <div className="absolute top-4 right-4">
          <IndicadorConexion />
          <ThemeToggle />
        </div>

        <div className="lg:hidden">
          <Marca />
        </div>

        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="text-xl font-bold">Iniciar sesión</CardTitle>
            <CardDescription>Ingresa con tu correo y contraseña.</CardDescription>
          </CardHeader>
          {avisoSesion && (
            <CardContent>
              <p role="status" className="rounded-lg border border-solar/50 bg-solar/10 p-3 text-sm">
                {avisoSesion}
              </p>
            </CardContent>
          )}
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void enviar();
              }}
              className="grid gap-4"
            >
              <Campo etiqueta="Correo">
                <Input
                  type="email"
                  autoComplete="username"
                  placeholder="nombre@sigev.test"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                />
              </Campo>
              <Campo etiqueta="Contraseña">
                <Input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Campo>

              {error && <MensajeError>{error}</MensajeError>}

              <Button type="submit" size="lg" disabled={enviando} className="w-full">
                {enviando ? 'Ingresando…' : 'Iniciar sesión'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-xs text-muted-foreground lg:hidden">Prototipo académico · datos simulados</p>
      </main>
    </div>
  );
}
