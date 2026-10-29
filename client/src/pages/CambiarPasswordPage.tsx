import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Check, KeyRound, LogOut, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Campo } from '@/components/Campo';
import { LogoSigev } from '@/components/LogoSigev';
import { MensajeError } from '@/components/MensajeError';
import { useAuth } from '@/hooks/useAuth';
import { avisar } from '@/lib/avisos';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { RUTA_INICIO, type Usuario } from '@/types';

// Requisitos de una contraseña propia (los mismos que valida el servidor).
const REQUISITOS: { texto: string; cumple: (clave: string) => boolean }[] = [
  { texto: 'Al menos 10 caracteres', cumple: (c) => c.length >= 10 },
  { texto: 'Al menos una letra', cumple: (c) => /[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(c) },
  { texto: 'Al menos un número', cumple: (c) => /\d/.test(c) },
];

// Cambio de contraseña. Es obligatorio cuando el administrador asignó una contraseña temporal.
export function CambiarPasswordPage() {
  const { usuario, actualizarUsuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const obligatorio = Boolean(usuario?.debeCambiarPassword);

  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  const cumpleTodo = REQUISITOS.every((r) => r.cumple(nueva));
  const coinciden = nueva.length > 0 && nueva === confirmacion;

  async function enviar() {
    setError(null);
    if (!cumpleTodo) return setError('La nueva contraseña no cumple los requisitos.');
    if (!coinciden) return setError('La confirmación no coincide con la nueva contraseña.');
    setEnviando(true);
    try {
      const actualizado = await api<Usuario>('/auth/cambiar-password', {
        method: 'POST',
        body: JSON.stringify({ actual, nueva }),
      });
      actualizarUsuario(actualizado);
      avisar.exito('Contraseña actualizada', 'Úsala la próxima vez que inicies sesión.');
      setListo(true);
      setActual('');
      setNueva('');
      setConfirmacion('');
      if (obligatorio) navigate(RUTA_INICIO[actualizado.rol], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-3xl border bg-card p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <LogoSigev className="h-12 w-[38px] shrink-0" />
          <p className="font-heading text-2xl font-extrabold text-sidebar dark:text-white">SIGEV</p>
        </div>

        <h1 className="mt-8 inline-flex items-center gap-2 font-heading text-2xl font-bold">
          <KeyRound className="size-6 text-primary" /> Cambiar contraseña
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {obligatorio
            ? `Hola, ${usuario?.nombre.split(' ')[0]}. Por seguridad, cambia la contraseña temporal que te asignó el administrador antes de continuar.`
            : 'Escribe tu contraseña actual y la nueva.'}
        </p>

        <form
          className="mt-6 grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar();
          }}
        >
          <Campo etiqueta={obligatorio ? 'Contraseña temporal' : 'Contraseña actual'}>
            <Input type="password" autoComplete="current-password" required value={actual} onChange={(e) => setActual(e.target.value)} />
          </Campo>
          <Campo etiqueta="Nueva contraseña">
            <Input type="password" autoComplete="new-password" required maxLength={72} value={nueva} onChange={(e) => setNueva(e.target.value)} />
          </Campo>
          <ul className="grid gap-1 text-sm">
            {REQUISITOS.map((r) => {
              const ok = r.cumple(nueva);
              return (
                <li key={r.texto} className={cn('inline-flex items-center gap-1.5', ok ? 'text-primary' : 'text-muted-foreground')}>
                  {ok ? <Check className="size-4" /> : <X className="size-4" />} {r.texto}
                </li>
              );
            })}
          </ul>
          <Campo etiqueta="Confirma la nueva contraseña">
            <Input
              type="password"
              autoComplete="new-password"
              required
              value={confirmacion}
              aria-invalid={(confirmacion.length > 0 && !coinciden) || undefined}
              onChange={(e) => setConfirmacion(e.target.value)}
            />
          </Campo>

          {error && <MensajeError>{error}</MensajeError>}
          {listo && !obligatorio && (
            <p role="status" className="rounded-lg bg-accent px-3 py-2 text-sm">
              Tu contraseña se cambió correctamente.
            </p>
          )}

          <Button type="submit" size="lg" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Cambiar contraseña'}
          </Button>
        </form>

        <div className="mt-4 flex justify-center">
          {obligatorio ? (
            <Button
              variant="ghost"
              onClick={() => {
                cerrarSesion();
                navigate('/login', { replace: true });
              }}
            >
              <LogOut /> Cerrar sesión
            </Button>
          ) : (
            <Button variant="ghost" asChild>
              <Link to="/">
                <ArrowLeft /> Volver
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
