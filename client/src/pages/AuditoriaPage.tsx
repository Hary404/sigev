import { useEffect, useState } from 'react';
import { FilterX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Campo } from '@/components/Campo';
import { EstadoBadge } from '@/components/EstadoBadge';
import { FilaMensaje } from '@/components/FilaMensaje';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { SelectNativo } from '@/components/SelectNativo';
import { api } from '@/lib/api';
import type { Tono } from '@/lib/estados';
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
  PASSWORD_RESTABLECIDA: { texto: 'Contraseña restablecida', tono: 'violeta' },
  PROYECTO_CREADO: { texto: 'Proyecto creado', tono: 'teal' },
  PROYECTO_EDITADO: { texto: 'Proyecto editado', tono: 'teal' },
  VISITA_PROGRAMADA: { texto: 'Visita programada', tono: 'azul' },
  VISITA_REPROGRAMADA: { texto: 'Visita reprogramada', tono: 'azul' },
  VISITA_FINALIZADA: { texto: 'Visita finalizada', tono: 'teal' },
  VISITA_REVISADA: { texto: 'Visita revisada', tono: 'verde' },
  COMPROMISO_SEGUIMIENTO: { texto: 'Seguimiento a compromiso', tono: 'violeta' },
  OBSERVACION_ESTADO: { texto: 'Estado de observación', tono: 'violeta' },
};

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'America/Bogota',
  });

// Bitácora de auditoría (solo administrador): quién hizo qué y cuándo.
export function AuditoriaPage() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [accion, setAccion] = useState('');
  const [usuarioId, setUsuarioId] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Usuario[]>('/usuarios').then(setUsuarios).catch(() => setUsuarios([]));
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

  return (
    <>
      <PageHeader
        titulo="Auditoría"
        descripcion="Registro de quién hizo qué y cuándo en el sistema. Se muestran los 300 eventos más recientes."
      />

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
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setAccion('');
              setUsuarioId('');
              setDesde('');
              setHasta('');
            }}
          >
            <FilterX /> Limpiar filtros
          </Button>
        )}
      </div>

      {error && <MensajeError>{error}</MensajeError>}

      <Card className="gap-0 py-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-5">Fecha y hora</TableHead>
              <TableHead>Usuario</TableHead>
              <TableHead>Acción</TableHead>
              <TableHead>Detalle</TableHead>
              <TableHead>IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando && <FilaMensaje columnas={5}>Cargando bitácora…</FilaMensaje>}
            {!cargando && eventos.length === 0 && <FilaMensaje columnas={5}>No hay eventos con estos filtros.</FilaMensaje>}
            {eventos.map((e) => {
              const info = ACCIONES[e.accion] ?? { texto: e.accion, tono: 'gris' as Tono };
              return (
                <TableRow key={e.id}>
                  <TableCell className="pl-5 whitespace-nowrap tabular-nums">{fechaHora(e.creadoEn)}</TableCell>
                  <TableCell>
                    {e.usuario ? (
                      <>
                        <span className="font-medium">{e.usuario.nombre}</span>
                        <span className="block text-xs text-muted-foreground">{NOMBRE_ROL[e.usuario.rol]}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">{e.correo ?? '—'}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <EstadoBadge tono={info.tono}>{info.texto}</EstadoBadge>
                  </TableCell>
                  <TableCell className="max-w-md whitespace-normal text-sm text-muted-foreground">
                    {e.detalle ?? (e.entidad ? `${e.entidad}` : '—')}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums">{e.ip ?? '—'}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
