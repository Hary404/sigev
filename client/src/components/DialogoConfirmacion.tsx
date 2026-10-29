import { useState, useSyncExternalStore } from 'react';
import { AlertDialog } from 'radix-ui';
import { CircleHelp, Eye, EyeOff, LockKeyhole, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { obtenerConfirmacion, responderConfirmacion, suscribirConfirmacion } from '@/lib/confirmar';
import { cn } from '@/lib/utils';

// Campo de contraseña con su error; se monta de nuevo en cada solicitud (key), así empieza vacío.
function ConPassword({
  accion,
  textoConfirmar,
  textoCancelar,
  peligro,
}: {
  accion: (password: string) => Promise<void>;
  textoConfirmar: string;
  textoCancelar: string;
  peligro: boolean;
}) {
  const [password, setPassword] = useState('');
  const [ver, setVer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      await accion(password);
      responderConfirmacion(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar la acción');
      setPassword('');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (password && !enviando) void enviar();
      }}
    >
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Tu contraseña</span>
        <div className="relative">
          <Input
            type={ver ? 'text' : 'password'}
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={error ? true : undefined}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setVer((v) => !v)}
            aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
          >
            {ver ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {error && (
          <span role="alert" className="text-xs font-medium text-destructive">
            {error}
          </span>
        )}
      </label>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <AlertDialog.Cancel asChild>
          <Button type="button" variant="outline" size="lg" disabled={enviando}>
            {textoCancelar}
          </Button>
        </AlertDialog.Cancel>
        <Button
          type="submit"
          size="lg"
          disabled={!password || enviando}
          className={cn(peligro && 'bg-destructive text-white hover:bg-destructive/85')}
        >
          {enviando ? 'Verificando…' : textoConfirmar}
        </Button>
      </div>
    </form>
  );
}

// Diálogo que muestra las confirmaciones pedidas con confirmar(); va una sola vez en main.tsx.
export function DialogoConfirmacion() {
  const { abierta, solicitud } = useSyncExternalStore(suscribirConfirmacion, obtenerConfirmacion);
  const peligro = solicitud?.peligro ?? false;
  const conPassword = solicitud?.conPassword;
  const Icono = conPassword ? LockKeyhole : peligro ? TriangleAlert : CircleHelp;
  const textoConfirmar = solicitud?.textoConfirmar ?? 'Confirmar';
  const textoCancelar = solicitud?.textoCancelar ?? 'Cancelar';

  return (
    <AlertDialog.Root open={abierta} onOpenChange={(o) => !o && responderConfirmacion(false)}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[80] bg-black/45 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-[80] grid w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl bg-popover p-6 text-popover-foreground shadow-2xl ring-1 ring-foreground/10 duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-bottom-2">
          <div className="grid gap-2">
            <span
              className={cn(
                'mb-1 flex size-11 items-center justify-center rounded-xl',
                peligro ? 'bg-destructive/10 text-destructive' : 'bg-accent text-accent-foreground',
              )}
            >
              <Icono className="size-5" />
            </span>
            <AlertDialog.Title className="font-heading text-lg leading-snug font-bold text-balance">
              {solicitud?.titulo}
            </AlertDialog.Title>
            {solicitud?.descripcion ? (
              <AlertDialog.Description className="text-sm text-muted-foreground">{solicitud.descripcion}</AlertDialog.Description>
            ) : (
              <AlertDialog.Description className="sr-only">Confirma o cancela la acción.</AlertDialog.Description>
            )}
            {conPassword && (
              <p className="text-sm text-muted-foreground">Por seguridad, escribe tu contraseña para confirmar.</p>
            )}
          </div>

          {conPassword ? (
            <ConPassword
              key={solicitud?.titulo}
              accion={conPassword}
              textoConfirmar={textoConfirmar}
              textoCancelar={textoCancelar}
              peligro={peligro}
            />
          ) : (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <AlertDialog.Cancel asChild>
                <Button variant="outline" size="lg">
                  {textoCancelar}
                </Button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <Button
                  size="lg"
                  className={cn(peligro && 'bg-destructive text-white hover:bg-destructive/85')}
                  onClick={() => responderConfirmacion(true)}
                >
                  {textoConfirmar}
                </Button>
              </AlertDialog.Action>
            </div>
          )}
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
