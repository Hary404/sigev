import { useNavigate } from 'react-router';
import { ChevronDown, KeyRound, LogOut } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/hooks/useAuth';
import { useCola } from '@/hooks/useCola';
import { confirmar } from '@/lib/confirmar';
import { iniciales } from '@/lib/texto';
import { NOMBRE_ROL } from '@/types';

export function UserMenu() {
  const { usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const { pendientes, errores } = useCola();
  if (!usuario) return null;

  async function salir() {
    // Los registros sin enviar no se borran: quedan en el dispositivo hasta que este usuario vuelva a entrar.
    const sinEnviar = pendientes + errores;
    if (
      sinEnviar > 0 &&
      !(await confirmar({
        titulo: '¿Cerrar sesión con registros sin enviar?',
        descripcion: `Tienes ${sinEnviar} registro(s) sin sincronizar. Quedarán guardados en este dispositivo y se enviarán cuando vuelvas a iniciar sesión.`,
        textoConfirmar: 'Cerrar sesión',
      }))
    ) {
      return;
    }
    cerrarSesion();
    navigate('/login', { replace: true });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 gap-2 px-2">
          <Avatar className="size-8">
            <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
              {iniciales(usuario.nombre)}
            </AvatarFallback>
          </Avatar>
          <span className="hidden text-left leading-tight sm:grid">
            <span className="text-sm font-semibold">{usuario.nombre}</span>
            <span className="text-xs text-muted-foreground">{NOMBRE_ROL[usuario.rol]}</span>
          </span>
          <ChevronDown className="hidden size-4 text-muted-foreground sm:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="grid">
          <span>{usuario.nombre}</span>
          <span className="text-xs font-normal text-muted-foreground">{usuario.correo}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/cambiar-password')}>
          <KeyRound /> Cambiar contraseña
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void salir()}>
          <LogOut /> Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}