import { Fragment, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Activity, FileSpreadsheet, FilterX, LockKeyhole, LogIn, ShieldAlert } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarraAnimada } from '@/components/Animados';
import { Campo } from '@/components/Campo';
import { EstadoBadge } from '@/components/EstadoBadge';
import { FilasCargando } from '@/components/Cargando';
import { EstadoVacio } from '@/components/EstadoVacio';
import { FilaMensaje } from '@/components/FilaMensaje';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { SelectNativo } from '@/components/SelectNativo';
import { TarjetaIndicador } from '@/components/TarjetaIndicador';
import { api } from '@/lib/api';
import { avisar } from '@/lib/avisos';
import { descargarExcel, marcaGenerado } from '@/lib/excel';
import type { Tono } from '@/lib/estados';
import { iniciales } from '@/lib/texto';
import { cn } from '@/lib/utils';
import { NOMBRE_ROL, type Rol, type Usuario } from '@/types';

interface Evento {
  id: string;
  accion: string;
  correo: string | null;
  entidad: string | null;
  entidadId: string | null;
  detalle: string | null;
  ip: string | null;
  creadoEn: string;
  usuario: { nombre: string; rol: Rol } | null;
}

interface ResumenAuditoria {
  eventosHoy: number;
  accesosHoy: number;
  fallidos7: number;
  bloqueadas: number;
  dias: { fecha: string; eventos: number; fallidos: number }[];
}

// Nombre y color de cada acción de la bitácora.
const ACCIONES: Record<string, { texto: string; tono: Tono }> = {
  LOGIN: { texto: 'Inicio de sesión', tono: 'teal' },
  LOGIN_FALLIDO: { texto: 'Intento fallido', tono: 'ambar' },
  LOGIN_BLOQUEADO: { texto: 'Ingreso con cuenta bloqueada', tono: 'rojo' },
  CUENTA_BLOQUEADA: { texto: 'Cuenta bloqueada', tono: 'rojo' },
  CAMBIO_PASSWORD: { texto: 'Cambio de contraseña', tono: 'azul' },
  USUARIO_CREADO: { texto: 'Usuario creado', tono: 'azul' },
  USUARIO_EDITADO: { texto: 'Usuario editado', tono: 'azul' },
  USUARIO_DESACTIVADO: { texto: 'Usuario desactivado', tono: 'gris' },
  USUARIO_ACTIVADO: { texto: 'Usuario activado', tono: 'verde' },
  USUARIO_DESBLOQUEADO: { texto: 'Usuario desbloqueado', tono: 'verde' },
  USUARIO_ELIMINADO: { texto: 'Usuario eliminado', tono: 'rojo' },
  REAUTENTICACION_FALLIDA: { texto: 'Contraseña incorrecta al confirmar', tono: 'ambar' },
  PASSWORD_RESTABLECIDA: { texto: 'Contraseña restablecida', tono: 'violeta' },
  PROYECTO_CREADO: { texto: 'Proyecto creado', tono: 'teal' },
  PROYECTO_EDITADO: { texto: 'Proyecto editado', tono: 'teal' },
  PROYECTO_ELIMINADO: { texto: 'Proyecto eliminado', tono: 'rojo' },
  VISITA_PROGRAMADA: { texto: 'Visita programada', tono: 'azul' },
  VISITA_REPROGRAMADA: { texto: 'Visita reprogramada', tono: 'azul' },
  VISITA_FINALIZADA: { texto: 'Visita finalizada', tono: 'teal' },
  VISITA_REVISADA: { texto: 'Visita revisada', tono: 'verde' },
  COMPROMISO_SEGUIMIENTO: { texto: 'Seguimiento a compromiso', tono: 'violeta' },
  OBSERVACION_ESTADO: { texto: 'Estado de observación', tono: 'violeta' },
};

const infoAccion = (accion: string) => ACCIONES[accion] ?? { texto: accion, tono: 'gris' as Tono };

// Color de la barra de "acciones más frecuentes" según el tono de la acción.
const COLOR_TONO: Record<Tono, string> = {
  azul: 'bg-blue-500',
  ambar: 'bg-amber-500',
  violeta: 'bg-violet-500',
  teal: 'bg-teal-500',
  verde: 'bg-green-500',
  gris: 'bg-muted-foreground/50',
  rojo: 'bg-red-500',
};

const ZONA = 'America/Bogota';
const diaDe = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONA }); // AAAA-MM-DD
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', second: '2-digit', timeZone: ZONA });
const fechaHoraLarga = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'medium', timeZone: ZONA });

// "Hoy", "Ayer" o "lunes 26 de octubre" para los encabezados de cada día.
function nombreDia(dia: string): string {
  const hoy = diaDe(new Date().toISOString());
  const ayer = diaDe(new Date(Date.now() - 86_400_000).toISOString());
  const largo = new Date(`${dia}T12:00:00-05:00`).toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: ZONA,
  });
  if (dia === hoy) return `Hoy · ${largo}`;
  if (dia === ayer) return `Ayer · ${largo}`;
  return largo.charAt(0).toUpperCase() + largo.slice(1);
}

// Texto del detalle cuando el evento no trae uno propio.
function detalleDe(e: Evento): string {
  if (e.detalle) return e.detalle;
  if (e.accion === 'LOGIN') return 'Ingresó al sistema';
  if (e.accion === 'LOGIN_FALLIDO') return 'Contraseña incorrecta';
  if (e.accion === 'CAMBIO_PASSWORD') return 'Cambió su propia contraseña';
  return e.entidad ?? '—';
}

// La IP del propio servidor se muestra como "Este equipo".
const IP_LOCAL = new Set(['::1', '127.0.0.1', '::ffff:127.0.0.1']);
const textoIp = (ip: string | null) => (ip ? (IP_LOCAL.has(ip) ? 'Este equipo' : ip.replace('::ffff:', '')) : '—');

// Bitácora de auditoría (solo administrador): quién hizo qué y cuándo.
export function AuditoriaPage() {
  const navigate = useNavigate();
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [resumen, setResumen] = useState<ResumenAuditoria | null>(null);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [accion, setAccion] = useState('');
  const [usuarioId, setUsuarioId] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Usuario[]>('/usuarios').then(setUsuarios).catch(() => setUsuarios([]));
    api<ResumenAuditoria>('/auditoria/resumen').then(setResumen).catch(() => setResumen(null));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (accion) params.set('accion', accion);
    if (usuarioId) params.set('usuarioId', usuarioId);
    if (desde) params.set('desde', desde);
    if (hasta) params.set('hasta', hasta);
    api<Evento[]>(`/auditoria?${params.toString()}`)
      .then((lista) => {
        setEventos(lista);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar la bitácora'))
      .finally(() => setCargando(false));
  }, [accion, usuarioId, desde, hasta]);

  const hayFiltros = Boolean(accion || usuarioId || desde || hasta);

  // Atajos de las tarjetas y la gráfica: aplican varios filtros a la vez (y si ya están, los quitan).
  // Se toman de los 14 días que manda el servidor (el último es hoy).
  const hoy = resumen?.dias.at(-1)?.fecha ?? diaDe(new Date().toISOString());
  const hace7 = resumen?.dias.at(-7)?.fecha ?? hoy;
  const filtroActual = (a: string, d: string, h: string) => accion === a && desde === d && hasta === h && !usuarioId;
  function atajo(a: string, d: string, h: string) {
    const quitar = filtroActual(a, d, h);
    setAccion(quitar ? '' : a);
    setUsuarioId('');
    setDesde(quitar ? '' : d);
    setHasta(quitar ? '' : h);
  }
  function limpiar() {
    setAccion('');
    setUsuarioId('');
    setDesde('');
    setHasta('');
  }

  // Eventos agrupados por día (ya vienen del más reciente al más antiguo).
  const grupos: { dia: string; eventos: Evento[] }[] = [];
  for (const e of eventos) {
    const dia = diaDe(e.creadoEn);
    const ultimo = grupos.at(-1);
    if (ultimo?.dia === dia) ultimo.eventos.push(e);
    else grupos.push({ dia, eventos: [e] });
  }

  // Acciones más frecuentes entre los eventos que se están viendo.
  const frecuencia = Object.entries(
    eventos.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.accion]: (acc[e.accion] ?? 0) + 1 }), {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxFrecuencia = frecuencia[0]?.[1] ?? 1;

  const maxDia = Math.max(1, ...(resumen?.dias.map((d) => d.eventos) ?? []));

  function exportar() {
    const { fecha, texto } = marcaGenerado();
    const filtros = [
      accion && `Acción: ${infoAccion(accion).texto}`,
      usuarioId && `Usuario: ${usuarios.find((u) => u.id === usuarioId)?.nombre ?? ''}`,
      desde && `Desde ${desde}`,
      hasta && `Hasta ${hasta}`,
    ].filter(Boolean);
    descargarExcel({
      nombreArchivo: `SIGEV_auditoria_${fecha}`,
      hoja: 'Auditoría',
      titulo: 'SIGEV · Bitácora de auditoría',
      subtitulo: `Generado el ${texto} · ${filtros.length ? filtros.join(' · ') : 'Sin filtros'} · ${eventos.length} evento(s) · Datos simulados`,
      filas: eventos,
      columnas: [
        { titulo: 'Fecha y hora', ancho: 24, valor: (e) => fechaHoraLarga(e.creadoEn) },
        { titulo: 'Usuario', ancho: 26, valor: (e) => e.usuario?.nombre ?? '' },
        { titulo: 'Rol', ancho: 18, valor: (e) => (e.usuario ? NOMBRE_ROL[e.usuario.rol] : '') },
        { titulo: 'Correo', ancho: 28, valor: (e) => e.correo ?? '' },
        { titulo: 'Acción', ancho: 26, valor: (e) => infoAccion(e.accion).texto },
        { titulo: 'Detalle', ancho: 44, valor: (e) => detalleDe(e) },
        { titulo: 'Elemento', ancho: 14, valor: (e) => e.entidad ?? '' },
        { titulo: 'IP', ancho: 16, valor: (e) => textoIp(e.ip) },
      ],
    });
    avisar.exito('Reporte descargado', `${eventos.length} evento(s) en Excel`);
  }

  return (
    <>
      <PageHeader
        titulo="Auditoría"
        acciones={
          <Button variant="outline" size="lg" onClick={exportar} disabled={cargando || eventos.length === 0}>
            <FileSpreadsheet /> Descargar Excel
          </Button>
        }
      />

      {/* Indicadores de seguridad */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TarjetaIndicador
          etiqueta="Eventos hoy"
          valor={resumen?.eventosHoy ?? 0}
          detalle="ver todo lo de hoy"
          icono={Activity}
          activa={filtroActual('', hoy, hoy)}
          onClick={() => atajo('', hoy, hoy)}
        />
        <TarjetaIndicador
          etiqueta="Inicios de sesión hoy"
          valor={resumen?.accesosHoy ?? 0}
          detalle="ver quién entró hoy"
          icono={LogIn}
          activa={filtroActual('LOGIN', hoy, hoy)}
          onClick={() => atajo('LOGIN', hoy, hoy)}
        />
        <TarjetaIndicador
          etiqueta="Intentos fallidos"
          valor={resumen?.fallidos7 ?? 0}
          detalle="de inicio de sesión · 7 días"
          icono={ShieldAlert}
          alerta
          activa={filtroActual('LOGIN_FALLIDO', hace7, hoy)}
          onClick={() => atajo('LOGIN_FALLIDO', hace7, hoy)}
        />
        <TarjetaIndicador
          etiqueta="Cuentas bloqueadas"
          valor={resumen?.bloqueadas ?? 0}
          detalle={resumen?.bloqueadas ? 'ver y desbloquear en Usuarios' : 'ninguna ahora · ver en Usuarios'}
          icono={LockKeyhole}
          alerta
          onClick={() => navigate('/admin?estado=BLOQUEADAS')}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Actividad diaria */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-bold">Actividad de los últimos 14 días</CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>Toca un día para ver sus eventos.</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary" /> Eventos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-destructive" /> Intentos fallidos
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {resumen ? (
              <div className="grid h-44 grid-cols-14 items-end gap-1.5 sm:gap-2" role="img" aria-label="Eventos por día">
                {resumen.dias.map((d) => {
                  const fecha = new Date(`${d.fecha}T12:00:00-05:00`);
                  const esHoy = d.fecha === diaDe(new Date().toISOString());
                  return (
                    <button
                      key={d.fecha}
                      type="button"
                      onClick={() => atajo('', d.fecha, d.fecha)}
                      aria-pressed={filtroActual('', d.fecha, d.fecha)}
                      aria-label={`Ver eventos del ${fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: ZONA })}`}
                      className={cn(
                        'group flex h-full cursor-pointer flex-col items-center justify-end gap-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        filtroActual('', d.fecha, d.fecha) && 'bg-accent',
                      )}
                    >
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums opacity-0 transition-opacity group-hover:opacity-100">
                        {d.eventos}
                      </span>
                      <div
                        title={`${fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: ZONA })}: ${d.eventos} evento(s), ${d.fallidos} fallido(s)`}
                        className="flex w-full max-w-7 flex-col justify-end overflow-hidden rounded-md bg-muted transition-[filter] group-hover:brightness-110"
                        style={{ height: `${Math.max(4, (d.eventos / maxDia) * 100)}%` }}
                      >
                        <div className="w-full bg-destructive" style={{ height: d.eventos ? `${(d.fallidos / d.eventos) * 100}%` : 0 }} />
                        <div
                          className={cn('w-full flex-1', d.eventos ? (esHoy ? 'bg-solar' : 'bg-primary') : 'bg-transparent')}
                          style={{ order: -1 }}
                        />
                      </div>
                      <span className={cn('text-[11px] tabular-nums', esHoy ? 'font-bold text-foreground' : 'text-muted-foreground')}>
                        {fecha.toLocaleDateString('es-CO', { day: 'numeric', timeZone: ZONA })}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="esqueleto h-44 rounded-lg" />
            )}
          </CardContent>
        </Card>

        {/* Acciones más frecuentes en lo filtrado */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-bold">Acciones más frecuentes</CardTitle>
            <CardDescription>Entre los eventos que estás viendo.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {frecuencia.length === 0 && !cargando && <p className="text-sm text-muted-foreground">Sin eventos.</p>}
            {frecuencia.map(([clave, n]) => {
              const info = infoAccion(clave);
              return (
                <button
                  key={clave}
                  type="button"
                  onClick={() => setAccion(accion === clave ? '' : clave)}
                  className={cn('grid gap-1 rounded-md p-1 text-left transition-colors hover:bg-muted', accion === clave && 'bg-accent')}
                >
                  <span className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate">{info.texto}</span>
                    <span className="font-medium tabular-nums">{n}</span>
                  </span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <BarraAnimada porcentaje={(n / maxFrecuencia) * 100} className={COLOR_TONO[info.tono]} />
                  </span>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Campo etiqueta="Acción">
          <SelectNativo value={accion} onChange={(e) => setAccion(e.target.value)}>
            <option value="">Todas</option>
            {Object.entries(ACCIONES).map(([clave, { texto }]) => (
              <option key={clave} value={clave}>
                {texto}
              </option>
            ))}
          </SelectNativo>
        </Campo>
        <Campo etiqueta="Usuario">
          <SelectNativo value={usuarioId} onChange={(e) => setUsuarioId(e.target.value)}>
            <option value="">Todos</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </SelectNativo>
        </Campo>
        <Campo etiqueta="Desde">
          <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
        </Campo>
        <Campo etiqueta="Hasta">
          <Input type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
        </Campo>
      </div>

      <div className="-mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{cargando ? 'Buscando…' : `${eventos.length} evento(s)`}</span>
        {hayFiltros && (
          <Button variant="ghost" size="sm" onClick={limpiar}>
            <FilterX /> Limpiar filtros
          </Button>
        )}
      </div>

      {error && <MensajeError>{error}</MensajeError>}

      <Card className="gap-0 py-0">
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-32 pl-5">Hora</TableHead>
              <TableHead>Usuario</TableHead>
              <TableHead>Acción</TableHead>
              <TableHead>Detalle</TableHead>
              <TableHead className="pr-5 text-right">Origen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando && <FilasCargando columnas={5} texto="Cargando bitácora…" />}
            {!cargando && eventos.length === 0 && (
              <FilaMensaje columnas={5}>
                <EstadoVacio
                  ilustracion="busqueda"
                  borde={false}
                  className="py-0"
                  titulo="Sin eventos"
                  descripcion="No hay eventos con estos filtros."
                  accion={
                    hayFiltros && (
                      <Button variant="outline" onClick={limpiar}>
                        Quitar filtros
                      </Button>
                    )
                  }
                />
              </FilaMensaje>
            )}
            {!cargando &&
              grupos.map((g) => (
                <Fragment key={g.dia}>
                  {/* Encabezado del día */}
                  <TableRow className="bg-muted/60 hover:bg-muted/60">
                    <TableCell colSpan={5} className="py-2 pl-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {nombreDia(g.dia)} · {g.eventos.length} evento(s)
                    </TableCell>
                  </TableRow>
                  {g.eventos.map((e) => {
                    const info = infoAccion(e.accion);
                    const riesgo = info.tono === 'rojo' || info.tono === 'ambar';
                    return (
                      <TableRow key={e.id} className={cn(riesgo && 'bg-red-50/40 dark:bg-red-950/15')}>
                        <TableCell className="pl-5 whitespace-nowrap text-muted-foreground tabular-nums">
                          <span title={fechaHoraLarga(e.creadoEn)}>{hora(e.creadoEn)}</span>
                        </TableCell>
                        <TableCell>
                          {e.usuario ? (
                            <div className="flex items-center gap-2.5">
                              <Avatar className="size-7">
                                <AvatarFallback className="bg-accent text-[11px] font-semibold text-accent-foreground">
                                  {iniciales(e.usuario.nombre)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <span className="block font-medium">{e.usuario.nombre}</span>
                                <span className="block text-xs text-muted-foreground">{NOMBRE_ROL[e.usuario.rol]}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="min-w-0">
                              <span className="block text-muted-foreground">{e.correo ?? 'Desconocido'}</span>
                              <span className="block text-xs text-muted-foreground">Correo no registrado</span>
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <EstadoBadge tono={info.tono}>{info.texto}</EstadoBadge>
                        </TableCell>
                        <TableCell className="max-w-md text-sm whitespace-normal text-muted-foreground">{detalleDe(e)}</TableCell>
                        <TableCell className="pr-5 text-right text-xs text-muted-foreground tabular-nums">{textoIp(e.ip)}</TableCell>
                      </TableRow>
                    );
                  })}
                </Fragment>
              ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
