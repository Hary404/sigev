import { Link, Outlet, useLocation } from 'react-router';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { EstadoSincronizacion } from '@/components/EstadoSincronizacion';
import { IndicadorConexion } from '@/components/IndicadorConexion';
import { Separator } from '@/components/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { ThemeToggle } from '@/components/ThemeToggle';
import { UserMenu } from '@/components/UserMenu';
import { useAuth } from '@/hooks/useAuth';
import { MENU } from '@/types';

export function Layout() {
  const { usuario } = useAuth();
  const { pathname } = useLocation();

  // Nombre de la sección actual para la ruta de navegación (Inicio / Visitas).
  const seccion = usuario
    ? (MENU[usuario.rol].find((item) => pathname === item.ruta || pathname.startsWith(`${item.ruta}/`))?.texto ??
      // El técnico llega al detalle (/visitas/:id) desde "Mis visitas"
      (pathname.startsWith('/visitas/') ? 'Detalle de visita' : undefined))
    : undefined;

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur">
          <SidebarTrigger aria-label="Mostrar u ocultar el menú" />
          <Separator orientation="vertical" className="data-[orientation=vertical]:h-5" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to="/">Inicio</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              {seccion && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage>{seccion}</BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto flex items-center gap-1">
            <IndicadorConexion />
            <EstadoSincronizacion />
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {/* La clave cambia con la ruta: cada pantalla entra con un desvanecido corto */}
          <div key={pathname} className="animar-entrada mx-auto grid w-full max-w-7xl min-w-0 gap-6 [&>*]:min-w-0">
            <Outlet />
          </div>
        </main>

        <footer className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 border-t px-4 py-4 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <span>SIGEV © 2026 · Prototipo académico de práctica empresarial</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-solar/15 px-2.5 py-0.5 font-medium text-amber-800 dark:text-solar">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-solar" />
            Datos simulados
          </span>
        </footer>
      </SidebarInset>
    </SidebarProvider>
  );
}