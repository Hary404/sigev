import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Dialog } from 'radix-ui';
import {
  Check,
  Clock,
  Copy,
  EllipsisVertical,
  FileSpreadsheet,
  FileText,
  FilterX,
  HardHat,
  KeyRound,
  LockKeyhole,
  LockOpen,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Campo } from '@/components/Campo';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { EstadoBadge } from '@/components/EstadoBadge';
import { EstadoVacio } from '@/components/EstadoVacio';
import { FilaMensaje } from '@/components/FilaMensaje';
import { TarjetaIndicador } from '@/components/TarjetaIndicador';
import { FilasCargando } from '@/components/Cargando';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { SelectNativo } from '@/components/SelectNativo';
import { useAuth } from '@/hooks/useAuth';
import { avisar } from '@/lib/avisos';
import { confirmarConPassword } from '@/lib/confirmar';
import { api } from '@/lib/api';
import { descargarExcel, marcaGenerado } from '@/lib/excel';
import type { Tono } from '@/lib/estados';
import { iniciales } from '@/lib/texto';
import { dentroDeUltimos, diaColombia, fechaHoraCompleta, haceCuanto, sinUsoDesde } from '@/lib/tiempo';
import { cn } from '@/lib/utils';
import { NOMBRE_ROL, type Rol, type Usuario } from '@/types';

interface UsuarioAdmin extends Usuario {
  activo: boolean;
  creadoEn: string;
  identificacion: string | null;
  cargo: string | null;
  dependencia: string | null;
  bloqueadoHasta: string | null;
  debeCambiarPassword: boolean;
  ultimoAcceso?: string | null; // último inicio de sesión (de la bitácora)
  historial?: { visitas: number; seguimientos: number }; // registros a su nombre
}

// Número de contrato dentro del campo "Cargo o número de contrato" (ej. "Contratista / 103-2026" → "103-2026").
const numeroContrato = (u: { cargo: string | null }) => u.cargo?.match(/\d+\s*-\s*\d{4}/)?.[0].replace(/\s/g, '') ?? null;

// Cantidad de registros a nombre del usuario; si hay alguno no se puede eliminar.
const tieneHistorial = (u: UsuarioAdmin) => (u.historial?.visitas ?? 0) + (u.historial?.seguimientos ?? 0);
const textoHistorial = (u: UsuarioAdmin) =>
  [
    u.historial?.visitas && `${u.historial.visitas} visita(s)`,
    u.historial?.seguimientos && `${u.historial.seguimientos} seguimiento(s)`,
  ]
    .filter(Boolean)
    .join(' y ');

// La cuenta está bloqueada por intentos fallidos si la fecha de bloqueo aún no pasa.
const estaBloqueada = (u: UsuarioAdmin) => u.bloqueadoHasta !== null && new Date(u.bloqueadoHasta) > new Date();

const ROLES: Rol[] = ['ADMINISTRADOR', 'COORDINADOR', 'TECNICO'];

interface FormProps {
  usuario?: UsuarioAdmin; // si llega, se edita; si no, se crea
  esYo: boolean;
  onGuardado: (u: UsuarioAdmin) => void;
  onCancelar: () => void;
  onCambiarEstado: (u: UsuarioAdmin) => void;
  onEliminar: (u: UsuarioAdmin) => void;
}

// Título de cada bloque del formulario.
function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: ReactNode }) {
  return (
    <section className="grid gap-4">
      <div>
        <h3 className="text-sm font-bold">{titulo}</h3>
        {descripcion && <p className="text-xs text-muted-foreground">{descripcion}</p>}
      </div>
      {children}
    </section>
  );
}

// Formulario para crear (HU-02, CA1) o editar (HU-02) un usuario. Se muestra en una ventana centrada.
function UsuarioForm({ usuario, esYo, onGuardado, onCancelar, onCambiarEstado, onEliminar }: FormProps) {
  const [nombre, setNombre] = useState(usuario?.nombre ?? '');
  const [correo, setCorreo] = useState(usuario?.correo ?? '');
  const [rol, setRol] = useState<Rol>(usuario?.rol ?? 'TECNICO');
  const [password, setPassword] = useState('');
  // Datos que aparecen en el informe de comisión (formato IPSE-TH-F74)
  const [identificacion, setIdentificacion] = useState(usuario?.identificacion ?? '');
  const [cargo, setCargo] = useState(usuario?.cargo ?? '');
  const [dependencia, setDependencia] = useState(usuario?.dependencia ?? '');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [copiada, setCopiada] = useState(false);

  // Genera una contraseña temporal aleatoria de 12 caracteres.
  function generarPassword() {
    const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const valores = crypto.getRandomValues(new Uint32Array(12));
    setPassword(Array.from(valores, (v) => caracteres[v % caracteres.length]).join(''));
    setCopiada(false);
  }

  async function copiarPassword() {
    try {
      await navigator.clipboard.writeText(password);
      setCopiada(true);
    } catch {
      setCopiada(false);
    }
  }

  async function enviar() {
    setError(null);
    const perfil = {
      identificacion: identificacion.trim() || null,
      cargo: cargo.trim() || null,
      dependencia: dependencia.trim() || null,
    };

    // Restablecer la contraseña de otra persona pide antes la contraseña del administrador.
    if (usuario && password) {
      let guardado: UsuarioAdmin | null = null;
      const ok = await confirmarConPassword(
        {
          titulo: `Restablecer la contraseña de ${usuario.nombre}`,
          descripcion: 'Se guardarán los cambios y la nueva contraseña será temporal: deberá cambiarla al entrar.',
          textoConfirmar: 'Guardar y restablecer',
        },
        async (confirmacion) => {
          guardado = await api<UsuarioAdmin>(`/usuarios/${usuario.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ nombre, correo, rol, ...perfil, password, confirmacion }),
          });
        },
      );
      if (ok && guardado) onGuardado(guardado);
      return;
    }

    setEnviando(true);
    try {
      const guardado = usuario
        ? await api<UsuarioAdmin>(`/usuarios/${usuario.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ nombre, correo, rol, ...perfil }),
          })
        : await api<UsuarioAdmin>('/usuarios', {
            method: 'POST',
            body: JSON.stringify({ nombre, correo, rol, password, ...perfil }),
          });
      onGuardado(guardado);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el usuario');
    } finally {
      setEnviando(false);
    }
  }

  // Quién puede recibir una contraseña nueva desde aquí: cuentas nuevas y personas que no son administradoras.
  const puedeRestablecer = !usuario || (!esYo && usuario.rol !== 'ADMINISTRADOR');

  const puedeEliminar = usuario && !esYo && tieneHistorial(usuario) === 0;

  return (
    <form
      className="flex max-h-[min(90dvh,52rem)] min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        void enviar();
      }}
    >
      <div className="border-b px-6 py-5">
        <div className="flex items-center gap-3 pr-8">
          <Avatar className="size-11">
            <AvatarFallback className={cn('font-semibold', AVATAR_ROL[rol])}>
              {nombre.trim() ? iniciales(nombre) : <UserPlus className="size-5" />}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <Dialog.Title className="truncate font-heading text-lg font-bold">
              {usuario ? `Editar a ${usuario.nombre}` : 'Nuevo usuario'}
            </Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">
              {usuario
                ? `${NOMBRE_ROL[usuario.rol]} · creado el ${fechaHoraCompleta(usuario.creadoEn)}`
                : 'Crea la cuenta y comparte la contraseña temporal.'}
            </Dialog.Description>
          </div>
        </div>
      </div>

      <div className="grid flex-1 content-start gap-7 overflow-y-auto px-6 py-6">
        <Seccion titulo="Datos de la cuenta">
          <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre completo">
            <Input required minLength={3} value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </Campo>
          <Campo etiqueta="Correo">
            <Input type="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </Campo>
          <Campo etiqueta="Rol" className="sm:col-span-2" ayuda={esYo ? 'No puedes cambiar tu propio rol.' : undefined}>
            <SelectNativo value={rol} disabled={esYo} onChange={(e) => setRol(e.target.value as Rol)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {NOMBRE_ROL[r]}
                </option>
              ))}
            </SelectNativo>
          </Campo>
          </div>
        </Seccion>

        {puedeRestablecer ? (
        <Seccion
          titulo={usuario ? 'Restablecer contraseña' : 'Contraseña temporal'}
          descripcion={
            usuario
              ? 'Déjala vacía para no cambiarla. Si escribes una, será temporal y se te pedirá tu contraseña para confirmar.'
              : 'Mínimo 8 caracteres. El usuario deberá cambiarla la primera vez que entre.'
          }
        >
          <div className="flex gap-2">
            <Input
              aria-label="Contraseña"
              required={!usuario}
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setCopiada(false);
              }}
              className="font-mono"
            />
            <Button type="button" variant="outline" size="lg" onClick={generarPassword}>
              <KeyRound /> Generar
            </Button>
            {password && (
              <Button type="button" variant="ghost" size="icon-lg" onClick={() => void copiarPassword()} aria-label="Copiar contraseña">
                {copiada ? <Check className="text-success" /> : <Copy />}
              </Button>
            )}
          </div>
        </Seccion>
        ) : (
          <Seccion titulo="Contraseña">
            <div className="flex gap-3 rounded-xl border bg-muted/40 p-4 text-sm">
              <LockKeyhole className="mt-0.5 size-4 shrink-0 text-primary" />
              {esYo ? (
                <p className="text-muted-foreground">
                  Tu contraseña no se cambia desde aquí. Usa{' '}
                  <Link to="/cambiar-password" className="font-medium text-primary underline-offset-4 hover:underline">
                    Cambiar contraseña
                  </Link>
                  , donde se pide la actual.
                </p>
              ) : (
                <p className="text-muted-foreground">
                  Por seguridad, la contraseña de un administrador no se puede restablecer desde la aplicación. Debe cambiarla él mismo
                  desde su cuenta.
                </p>
              )}
            </div>
          </Seccion>
        )}

        <Seccion titulo="Datos para el informe de comisión" descripcion="Opcionales. Aparecen en el formato IPSE-TH-F74 de cada visita.">
          <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="No. de identificación">
            <Input maxLength={20} value={identificacion} onChange={(e) => setIdentificacion(e.target.value)} />
          </Campo>
          <Campo etiqueta="Cargo o número de contrato">
            <Input maxLength={100} value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="Contratista / 102-2026" />
          </Campo>
          <Campo etiqueta="Dependencia" className="sm:col-span-2">
            <Input
              maxLength={100}
              value={dependencia}
              onChange={(e) => setDependencia(e.target.value)}
              placeholder="Subdirección de Contratos y Seguimiento"
            />
          </Campo>
          </div>
        </Seccion>

        {/* Estado de la cuenta: solo al editar a otra persona */}
        {usuario && !esYo && (
          <Seccion titulo="Estado de la cuenta">
            <div className="grid gap-3 rounded-xl border p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{usuario.activo ? 'Desactivar cuenta' : 'Activar cuenta'}</p>
                  <p className="text-xs text-muted-foreground">
                    {usuario.activo
                      ? 'No podrá iniciar sesión. Su historial se conserva y puedes reactivarla cuando quieras.'
                      : 'Volverá a poder iniciar sesión con su contraseña.'}
                  </p>
                </div>
                <Button type="button" variant="outline" onClick={() => onCambiarEstado(usuario)}>
                  {usuario.activo ? <UserX /> : <UserCheck />}
                  {usuario.activo ? 'Desactivar' : 'Activar'}
                </Button>
              </div>
              <Separator />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-destructive">Eliminar cuenta</p>
                  <p className="text-xs text-muted-foreground">
                    {puedeEliminar
                      ? 'Se borra definitivamente. Úsalo con cuentas creadas por error o de personas que nunca hicieron visitas.'
                      : `Tiene ${textoHistorial(usuario)} a su nombre. Para no perder ese historial solo se puede desactivar.`}
                  </p>
                </div>
                <Button type="button" variant="destructive" disabled={!puedeEliminar} onClick={() => onEliminar(usuario)}>
                  <Trash2 /> Eliminar
                </Button>
              </div>
            </div>
          </Seccion>
        )}

        {error && <MensajeError>{error}</MensajeError>}
      </div>

      <div className="flex justify-end gap-2 border-t bg-muted/40 px-6 py-4">
        <Button type="button" variant="ghost" size="lg" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" disabled={enviando}>
          {enviando ? 'Guardando…' : usuario ? 'Guardar cambios' : 'Crear usuario'}
        </Button>
      </div>
    </form>
  );
}

// Filtros de la lista. Cada uno es independiente y se combinan entre sí.
type FiltroRol = 'TODOS' | Rol;
type FiltroEstado = 'TODOS' | 'ACTIVOS' | 'ATENCION' | 'BLOQUEADAS' | 'SIN_USO' | 'INACTIVOS';
type FiltroCreado = 'TODOS' | '7' | '30' | '90' | '365' | 'RANGO';
type Orden = 'NOMBRE_ASC' | 'NOMBRE_DESC' | 'CREADO_DESC' | 'CREADO_ASC' | 'ACCESO_DESC' | 'ACCESO_ASC';

const OPCIONES_ROL: { valor: FiltroRol; texto: string }[] = [
  { valor: 'TODOS', texto: 'Todos los roles' },
  { valor: 'TECNICO', texto: 'Técnicos de campo' },
  { valor: 'COORDINADOR', texto: 'Coordinadores' },
  { valor: 'ADMINISTRADOR', texto: 'Administradores' },
];
const OPCIONES_ESTADO: { valor: FiltroEstado; texto: string }[] = [
  { valor: 'TODOS', texto: 'Todos los estados' },
  { valor: 'ACTIVOS', texto: 'Activos' },
  { valor: 'ATENCION', texto: 'Requieren atención' },
  { valor: 'BLOQUEADAS', texto: 'Bloqueadas por intentos fallidos' },
  { valor: 'SIN_USO', texto: 'Sin ingresar en 30 días' },
  { valor: 'INACTIVOS', texto: 'Inactivos' },
];
const OPCIONES_CREADO: { valor: FiltroCreado; texto: string }[] = [
  { valor: 'TODOS', texto: 'Cualquier fecha' },
  { valor: '7', texto: 'Últimos 7 días' },
  { valor: '30', texto: 'Últimos 30 días' },
  { valor: '90', texto: 'Últimos 3 meses' },
  { valor: '365', texto: 'Último año' },
  { valor: 'RANGO', texto: 'Elegir fechas…' },
];
const OPCIONES_ORDEN: { valor: Orden; texto: string }[] = [
  { valor: 'NOMBRE_ASC', texto: 'Nombre (A → Z)' },
  { valor: 'NOMBRE_DESC', texto: 'Nombre (Z → A)' },
  { valor: 'CREADO_DESC', texto: 'Creados más recientes' },
  { valor: 'CREADO_ASC', texto: 'Creados más antiguos' },
  { valor: 'ACCESO_DESC', texto: 'Último acceso más reciente' },
  { valor: 'ACCESO_ASC', texto: 'Último acceso más antiguo' },
];

const textoDe = <T extends string>(opciones: { valor: T; texto: string }[], valor: T) =>
  opciones.find((o) => o.valor === valor)?.texto ?? '';

const TONO_ROL: Record<Rol, Tono> = { ADMINISTRADOR: 'violeta', COORDINADOR: 'azul', TECNICO: 'teal' };
const AVATAR_ROL: Record<Rol, string> = {
  ADMINISTRADOR: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
  COORDINADOR: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
  TECNICO: 'bg-accent text-accent-foreground',
};

// Cuenta que necesita algo del administrador: bloqueada o con contraseña temporal.
const requiereAtencion = (u: UsuarioAdmin) => u.activo && (estaBloqueada(u) || u.debeCambiarPassword);

const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function UsuariosPage() {
  const { usuario: yo } = useAuth();
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [rol, setRol] = useState<FiltroRol>('TODOS');
  // Se puede llegar ya filtrado, por ejemplo desde Auditoría: /admin?estado=ATENCION
  const [parametros] = useSearchParams();
  const [estado, setEstado] = useState<FiltroEstado>(() => {
    const inicial = parametros.get('estado');
    return OPCIONES_ESTADO.some((o) => o.valor === inicial) ? (inicial as FiltroEstado) : 'TODOS';
  });
  const [contrato, setContrato] = useState('');
  const [creado, setCreado] = useState<FiltroCreado>('TODOS');
  const [creadoDesde, setCreadoDesde] = useState('');
  const [creadoHasta, setCreadoHasta] = useState('');
  const [orden, setOrden] = useState<Orden>('NOMBRE_ASC');
  // null: sin formulario · 'nuevo': crear · UsuarioAdmin: editar ese usuario
  const [formulario, setFormulario] = useState<UsuarioAdmin | 'nuevo' | null>(null);

  useEffect(() => {
    api<UsuarioAdmin[]>('/usuarios')
      .then(setUsuarios)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar los usuarios'))
      .finally(() => setCargando(false));
  }, []);

  // Activa o desactiva una cuenta (HU-02, CA3).
  async function cambiarEstado(u: UsuarioAdmin) {
    setError(null);
    // Desactivar pide la contraseña del administrador; activar no.
    if (u.activo) {
      let actualizado: UsuarioAdmin | null = null;
      const ok = await confirmarConPassword(
        {
          titulo: `¿Desactivar la cuenta de ${u.nombre}?`,
          descripcion: 'No podrá iniciar sesión hasta que la vuelvas a activar. Su historial se conserva.',
          textoConfirmar: 'Desactivar',
          peligro: true,
        },
        async (confirmacion) => {
          actualizado = await api<UsuarioAdmin>(`/usuarios/${u.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ activo: false, confirmacion }),
          });
        },
      );
      if (!ok || !actualizado) return;
      const desactivado: UsuarioAdmin = actualizado;
      guardado(desactivado, false);
      setFormulario(null);
      avisar.exito('Cuenta desactivada', desactivado.nombre);
      return;
    }
    try {
      const actualizado = await api<UsuarioAdmin>(`/usuarios/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !u.activo }),
      });
      guardado(actualizado, false);
      setFormulario((f) => (f !== null && f !== 'nuevo' && f.id === actualizado.id ? null : f));
      avisar.exito(actualizado.activo ? 'Cuenta activada' : 'Cuenta desactivada', actualizado.nombre);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el usuario');
    }
  }

  // Elimina definitivamente una cuenta sin historial.
  async function eliminar(u: UsuarioAdmin) {
    setError(null);
    const ok = await confirmarConPassword(
      {
        titulo: `¿Eliminar la cuenta de ${u.nombre}?`,
        descripcion: `Se borrará definitivamente (${u.correo}). No se puede deshacer; en la auditoría quedará registrado que la eliminaste.`,
        textoConfirmar: 'Eliminar cuenta',
        peligro: true,
      },
      async (confirmacion) => {
        await api(`/usuarios/${u.id}`, { method: 'DELETE', body: JSON.stringify({ confirmacion }) });
      },
    );
    if (!ok) return;
    setUsuarios((lista) => lista.filter((x) => x.id !== u.id));
    setFormulario(null);
    avisar.exito('Cuenta eliminada', u.nombre);
  }

  // Quita el bloqueo por intentos fallidos.
  async function desbloquear(u: UsuarioAdmin) {
    setError(null);
    try {
      const actualizado = await api<UsuarioAdmin>(`/usuarios/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ desbloquear: true }),
      });
      guardado(actualizado, false);
      avisar.exito('Cuenta desbloqueada', `${actualizado.nombre} ya puede iniciar sesión.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo desbloquear el usuario');
    }
  }

  function guardado(u: UsuarioAdmin, cerrarFormulario = true) {
    const anterior = usuarios.find((x) => x.id === u.id);
    if (cerrarFormulario) avisar.exito(anterior ? 'Usuario actualizado' : 'Usuario creado', u.nombre);
    // El formulario no devuelve el último acceso: se conserva el que ya se conocía.
    const completo = {
      ...u,
      ultimoAcceso: u.ultimoAcceso ?? anterior?.ultimoAcceso ?? null,
      historial: u.historial ?? anterior?.historial ?? { visitas: 0, seguimientos: 0 },
    };
    setUsuarios((lista) => {
      const nueva = anterior ? lista.map((x) => (x.id === u.id ? completo : x)) : [...lista, completo];
      return nueva.sort((a, b) => a.nombre.localeCompare(b.nombre));
    });
    if (cerrarFormulario) setFormulario(null);
  }

  // ¿El usuario cumple con un estado?
  const cumpleEstado = (u: UsuarioAdmin, e: FiltroEstado) => {
    if (e === 'ACTIVOS') return u.activo;
    if (e === 'ATENCION') return requiereAtencion(u);
    if (e === 'BLOQUEADAS') return estaBloqueada(u);
    if (e === 'SIN_USO') return u.activo && sinUsoDesde(u.ultimoAcceso, 30);
    if (e === 'INACTIVOS') return !u.activo;
    return true;
  };
  const cumpleRol = (u: UsuarioAdmin, r: FiltroRol) => r === 'TODOS' || u.rol === r;

  // Conteos para los indicadores (sobre todas las cuentas).
  const activos = usuarios.filter((u) => u.activo);
  const tecnicosActivos = activos.filter((u) => u.rol === 'TECNICO').length;
  const enAtencion = usuarios.filter(requiereAtencion).length;
  const sinUso = usuarios.filter((u) => cumpleEstado(u, 'SIN_USO')).length;

  // Contratos registrados (sugerencias del filtro), ordenados por año y número.
  const contratos = [...new Set(usuarios.map(numeroContrato).filter((c): c is string => c !== null))].sort((a, b) => {
    const [na, aa] = a.split('-').map(Number);
    const [nb, ab] = b.split('-').map(Number);
    return ab - aa || na - nb;
  });
  const textoContrato = contrato.trim().toLowerCase();

  const texto = sinTildes(busqueda.trim());
  const visibles = usuarios
    .filter((u) => {
      if (!cumpleRol(u, rol) || !cumpleEstado(u, estado)) return false;
      if (textoContrato && !(numeroContrato(u) ?? u.cargo ?? '').toLowerCase().includes(textoContrato)) return false;
      if (creado !== 'TODOS' && creado !== 'RANGO' && !dentroDeUltimos(u.creadoEn, Number(creado))) return false;
      if (creado === 'RANGO') {
        const dia = diaColombia(u.creadoEn);
        if ((creadoDesde && dia < creadoDesde) || (creadoHasta && dia > creadoHasta)) return false;
      }
      if (!texto) return true;
      return sinTildes(`${u.nombre} ${u.correo} ${u.cargo ?? ''} ${u.dependencia ?? ''} ${u.identificacion ?? ''}`).includes(texto);
    })
    .sort((a, b) => {
      const acceso = (u: UsuarioAdmin) => u.ultimoAcceso ?? '';
      switch (orden) {
        case 'NOMBRE_DESC':
          return b.nombre.localeCompare(a.nombre);
        case 'CREADO_DESC':
          return b.creadoEn.localeCompare(a.creadoEn);
        case 'CREADO_ASC':
          return a.creadoEn.localeCompare(b.creadoEn);
        case 'ACCESO_DESC':
          return acceso(b).localeCompare(acceso(a));
        case 'ACCESO_ASC':
          return acceso(a).localeCompare(acceso(b));
        default:
          return a.nombre.localeCompare(b.nombre);
      }
    });

  const hayFiltros =
    busqueda.trim() !== '' || rol !== 'TODOS' || estado !== 'TODOS' || contrato.trim() !== '' || creado !== 'TODOS';

  function limpiarFiltros() {
    setBusqueda('');
    setRol('TODOS');
    setEstado('TODOS');
    setContrato('');
    setCreado('TODOS');
    setCreadoDesde('');
    setCreadoHasta('');
  }

  // Las tarjetas de arriba aplican (o quitan) un filtro.
  const alternarEstado = (e: FiltroEstado) => setEstado(estado === e ? 'TODOS' : e);

  function exportar() {
    const { fecha, texto: generado } = marcaGenerado();
    const filtros = [
      rol !== 'TODOS' && textoDe(OPCIONES_ROL, rol),
      estado !== 'TODOS' && textoDe(OPCIONES_ESTADO, estado),
      contrato.trim() && `Contrato «${contrato.trim()}»`,
      creado === 'RANGO'
        ? `Creados ${creadoDesde ? `desde ${creadoDesde}` : ''} ${creadoHasta ? `hasta ${creadoHasta}` : ''}`.trim()
        : creado !== 'TODOS' && `Creados: ${textoDe(OPCIONES_CREADO, creado).toLowerCase()}`,
      busqueda.trim() && `Búsqueda «${busqueda.trim()}»`,
    ].filter(Boolean);
    descargarExcel({
      nombreArchivo: `SIGEV_usuarios_${fecha}`,
      hoja: 'Usuarios',
      titulo: 'SIGEV · Reporte de usuarios',
      subtitulo: `Generado el ${generado} · ${filtros.length ? filtros.join(' · ') : 'Sin filtros'} · Orden: ${textoDe(OPCIONES_ORDEN, orden).toLowerCase()} · ${visibles.length} usuario(s) · Datos simulados`,
      filas: visibles,
      columnas: [
        { titulo: 'Nombre', ancho: 28, valor: (u) => u.nombre },
        { titulo: 'Correo', ancho: 30, valor: (u) => u.correo },
        { titulo: 'Rol', ancho: 18, valor: (u) => NOMBRE_ROL[u.rol] },
        { titulo: 'Identificación', ancho: 16, valor: (u) => u.identificacion },
        { titulo: 'Cargo o contrato', ancho: 28, valor: (u) => u.cargo },
        { titulo: 'Dependencia', ancho: 28, valor: (u) => u.dependencia },
        { titulo: 'Estado', ancho: 11, valor: (u) => (u.activo ? 'Activo' : 'Inactivo') },
        { titulo: 'Bloqueada', ancho: 11, valor: (u) => (estaBloqueada(u) ? 'Sí' : 'No') },
        { titulo: 'Contraseña temporal', ancho: 12, valor: (u) => (u.debeCambiarPassword ? 'Sí' : 'No') },
        { titulo: 'Último acceso', ancho: 22, valor: (u) => fechaHoraCompleta(u.ultimoAcceso) || 'Nunca' },
        { titulo: 'Creado', ancho: 22, valor: (u) => fechaHoraCompleta(u.creadoEn) },
      ],
    });
    avisar.exito('Reporte descargado', `${visibles.length} usuario(s) en Excel`);
  }

  return (
    <>
      <PageHeader
        titulo="Usuarios"
        descripcion="Cuentas de acceso, roles y estado de seguridad de cada persona."
        acciones={
          <>
            <Button variant="outline" size="lg" onClick={exportar} disabled={cargando || visibles.length === 0}>
              <FileSpreadsheet /> Descargar Excel
            </Button>
            <Button size="lg" onClick={() => setFormulario('nuevo')}>
              <Plus /> Nuevo usuario
            </Button>
          </>
        }
      />

      {/* Indicadores: tocar uno filtra la lista */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TarjetaIndicador
          etiqueta="Cuentas activas"
          valor={activos.length}
          detalle={`de ${usuarios.length} registradas`}
          icono={Users}
          activa={estado === 'ACTIVOS'}
          onClick={() => alternarEstado('ACTIVOS')}
        />
        <TarjetaIndicador
          etiqueta="Técnicos de campo"
          valor={tecnicosActivos}
          detalle="hacen las visitas"
          icono={HardHat}
          activa={rol === 'TECNICO'}
          onClick={() => setRol(rol === 'TECNICO' ? 'TODOS' : 'TECNICO')}
        />
        <TarjetaIndicador
          etiqueta="Requieren atención"
          valor={enAtencion}
          detalle="bloqueadas o con clave temporal"
          icono={ShieldAlert}
          alerta
          activa={estado === 'ATENCION'}
          onClick={() => alternarEstado('ATENCION')}
        />
        <TarjetaIndicador
          etiqueta="Sin ingresar en 30 días"
          valor={sinUso}
          detalle="cuentas activas sin uso"
          icono={Clock}
          activa={estado === 'SIN_USO'}
          onClick={() => alternarEstado('SIN_USO')}
        />
      </div>

      {/* Crear o editar: ventana centrada, sin mezclarse con la lista */}
      <Dialog.Root open={formulario !== null} onOpenChange={(abierto) => !abierto && setFormulario(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <Dialog.Content
            className="fixed top-1/2 left-1/2 z-50 w-[min(44rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl bg-popover text-popover-foreground shadow-2xl ring-1 ring-foreground/10 duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
          >
            <Dialog.Close
              aria-label="Cerrar"
              className="absolute top-4 right-4 z-10 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </Dialog.Close>
          {formulario !== null && (
            <UsuarioForm
              key={formulario === 'nuevo' ? 'nuevo' : formulario.id}
              usuario={formulario === 'nuevo' ? undefined : formulario}
              esYo={formulario !== 'nuevo' && formulario.id === yo?.id}
              onGuardado={guardado}
              onCancelar={() => setFormulario(null)}
              onCambiarEstado={(u) => void cambiarEstado(u)}
              onEliminar={(u) => void eliminar(u)}
            />
          )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {error && <MensajeError>{error}</MensajeError>}

      <Card className="gap-0 py-0">
        {/* Barra de búsqueda y filtros */}
        <div className="grid gap-3 border-b p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:max-w-sm">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Buscar usuarios"
                placeholder="Buscar por nombre, correo o cargo"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-9"
              />
            </div>
            <span className="text-sm text-muted-foreground sm:ml-auto">
              {visibles.length} de {usuarios.length} usuario(s)
            </span>
            {hayFiltros && (
              <Button variant="ghost" size="sm" onClick={limpiarFiltros}>
                <FilterX /> Limpiar filtros
              </Button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Campo etiqueta="Rol">
              <SelectNativo value={rol} onChange={(e) => setRol(e.target.value as FiltroRol)}>
                {OPCIONES_ROL.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto} ({usuarios.filter((u) => cumpleRol(u, o.valor)).length})
                  </option>
                ))}
              </SelectNativo>
            </Campo>
            <Campo etiqueta="Estado">
              <SelectNativo value={estado} onChange={(e) => setEstado(e.target.value as FiltroEstado)}>
                {OPCIONES_ESTADO.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto} ({usuarios.filter((u) => cumpleEstado(u, o.valor)).length})
                  </option>
                ))}
              </SelectNativo>
            </Campo>
            <Campo etiqueta="Número de contrato">
              <div className="relative">
                <FileText
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  list="contratos-registrados"
                  inputMode="numeric"
                  placeholder="Ej.: 103-2026 o 2026"
                  value={contrato}
                  onChange={(e) => setContrato(e.target.value)}
                  className="pl-9"
                />
                <datalist id="contratos-registrados">
                  {contratos.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </Campo>
            <Campo etiqueta="Fecha de creación">
              <SelectNativo value={creado} onChange={(e) => setCreado(e.target.value as FiltroCreado)}>
                {OPCIONES_CREADO.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </SelectNativo>
            </Campo>
            <Campo etiqueta="Ordenar por">
              <SelectNativo value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
                {OPCIONES_ORDEN.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </SelectNativo>
            </Campo>
          </div>

          {creado === 'RANGO' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:max-w-md">
              <Campo etiqueta="Creados desde">
                <Input
                  type="date"
                  value={creadoDesde}
                  max={creadoHasta || undefined}
                  onChange={(e) => setCreadoDesde(e.target.value)}
                />
              </Campo>
              <Campo etiqueta="Creados hasta">
                <Input
                  type="date"
                  value={creadoHasta}
                  min={creadoDesde || undefined}
                  onChange={(e) => setCreadoHasta(e.target.value)}
                />
              </Campo>
            </div>
          )}
        </div>

        <Table className="min-w-[860px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-5">Usuario</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Cargo y dependencia</TableHead>
              <TableHead>Último acceso</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando && <FilasCargando columnas={6} texto="Cargando usuarios…" />}
            {!cargando && visibles.length === 0 && (
              <FilaMensaje columnas={6}>
                <EstadoVacio
                  ilustracion="busqueda"
                  borde={false}
                  className="py-0"
                  titulo="Ningún usuario coincide"
                  descripcion="Prueba con otra búsqueda u otro filtro."
                  accion={
                    <Button variant="outline" onClick={limpiarFiltros}>
                      Quitar filtros
                    </Button>
                  }
                />
              </FilaMensaje>
            )}
            {!cargando &&
              visibles.map((u) => {
                const esYo = u.id === yo?.id;
                const bloqueada = estaBloqueada(u);
                return (
                  <TableRow key={u.id} className={cn(!u.activo && 'text-muted-foreground')}>
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-3">
                        <Avatar className={cn('size-9', !u.activo && 'opacity-50')}>
                          <AvatarFallback className={cn('text-xs font-semibold', AVATAR_ROL[u.rol])}>
                            {iniciales(u.nombre)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-medium">
                            {u.nombre}
                            {esYo && <Badge variant="outline">Tú</Badge>}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{u.correo}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <EstadoBadge tono={TONO_ROL[u.rol]}>{NOMBRE_ROL[u.rol]}</EstadoBadge>
                    </TableCell>
                    <TableCell className="max-w-56 whitespace-normal">
                      {u.cargo || u.dependencia ? (
                        <>
                          <span className="block text-sm">{u.cargo ?? '—'}</span>
                          <span className="block text-xs text-muted-foreground">{u.dependencia}</span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Sin datos de perfil</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span title={fechaHoraCompleta(u.ultimoAcceso) || undefined} className="text-sm">
                        {haceCuanto(u.ultimoAcceso)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <EstadoBadge tono={u.activo ? 'verde' : 'gris'}>{u.activo ? 'Activo' : 'Inactivo'}</EstadoBadge>
                        {bloqueada && <EstadoBadge tono="rojo">Bloqueada</EstadoBadge>}
                        {u.debeCambiarPassword && <EstadoBadge tono="ambar">Clave temporal</EstadoBadge>}
                      </div>
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex items-center justify-end gap-1">
                        {bloqueada && (
                          <Button variant="outline" size="sm" onClick={() => void desbloquear(u)}>
                            <LockOpen /> Desbloquear
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => setFormulario(u)}>
                          <Pencil /> Editar
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={`Más acciones para ${u.nombre}`}>
                              <EllipsisVertical />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {!esYo && u.rol !== 'ADMINISTRADOR' && (
                              <DropdownMenuItem onSelect={() => setFormulario(u)}>
                                <KeyRound /> Restablecer contraseña
                              </DropdownMenuItem>
                            )}
                            {!esYo && (
                              <>
                                <DropdownMenuItem onSelect={() => void cambiarEstado(u)}>
                                  {u.activo ? <UserX /> : <UserCheck />}
                                  {u.activo ? 'Desactivar cuenta' : 'Activar cuenta'}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                {tieneHistorial(u) === 0 ? (
                                  <DropdownMenuItem variant="destructive" onSelect={() => void eliminar(u)}>
                                    <Trash2 /> Eliminar cuenta
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem disabled className="max-w-64 flex-wrap items-start">
                                    <Trash2 className="mt-0.5" />
                                    <span className="flex-1">
                                      No se puede eliminar
                                      <span className="block text-xs text-muted-foreground">
                                        Tiene {textoHistorial(u)}. Solo se puede desactivar.
                                      </span>
                                    </span>
                                  </DropdownMenuItem>
                                )}
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}
