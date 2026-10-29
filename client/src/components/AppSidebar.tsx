import { NavLink, useLocation } from 'react-router';
import {
  CalendarCheck,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  RefreshCw,
  ScrollText,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { LogoSigev } from '@/components/LogoSigev';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';
import { useAuth } from '@/hooks/useAuth';
import { MENU, type Rol } from '@/types';

// Ícono de cada sección del menú.
const ICONOS: Record<string, LucideIcon> = {
  '/admin': Users,
  '/coordinador': LayoutDashboard,
  '/visitas': CalendarCheck,
  '/proyectos': FolderKanban,
  '/tecnico': ClipboardList,
  '/sincronizacion': RefreshCw,
  '/auditoria': ScrollText,
};

const TITULO_GRUPO: Record<Rol, string> = {
  ADMINISTRADOR: 'Administración',
  COORDINADOR: 'Coordinación',
  TECNICO: 'Trabajo de campo',
};

export function AppSidebar() {
  const { usuario } = useAuth();
  const { pathname } = useLocation();
  if (!usuario) return null;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              asChild
              tooltip="SIGEV · Inicio"
              // Menú contraído: solo el logo, centrado
              className="h-auto gap-3 py-2 group-data-[collapsible=icon]:justify-center"
            >
              <NavLink to="/">
                {/* Con "!" porque el botón del menú fuerza todos sus íconos a 16 px */}
                <LogoSigev className="h-11! w-[35px]! group-data-[collapsible=icon]:h-7! group-data-[collapsible=icon]:w-[22px]!" />
                <div className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                  <span className="font-heading text-xl leading-tight font-extrabold tracking-tight text-white">SIGEV</span>
                  <span className="truncate text-xs text-sidebar-foreground/70" title="Sistema de Información para la Gestión de Evidencias y Visitas">
                    Gestión de evidencias y visitas
                  </span>
                </div>
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/60">{TITULO_GRUPO[usuario.rol]}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {MENU[usuario.rol].map((item) => {
                const Icono = ICONOS[item.ruta] ?? LayoutDashboard;
                const activo = pathname === item.ruta || pathname.startsWith(`${item.ruta}/`);
                return (
                  <SidebarMenuItem key={item.ruta}>
                    <SidebarMenuButton
                      asChild
                      isActive={activo}
                      tooltip={item.texto}
                      // Opción activa: barra ámbar a la izquierda e ícono ámbar
                      className="h-9 data-active:shadow-[inset_3px_0_0_var(--sidebar-primary)] data-active:[&>svg]:text-sidebar-primary"
                    >
                      <NavLink to={item.ruta}>
                        <Icono />
                        <span>{item.texto}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  );
}