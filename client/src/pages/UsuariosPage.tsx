import { useEffect, useState } from 'react';
import { KeyRound, LockOpen, Pencil, Plus, UserCheck, UserX } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Campo } from '@/components/Campo';
import { EstadoBadge } from '@/components/EstadoBadge';
import { FilaMensaje } from '@/components/FilaMensaje';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { SelectNativo } from '@/components/SelectNativo';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { iniciales } from '@/lib/texto';
import { NOMBRE_ROL, type Rol, type Usuario } from '@/types';

interface UsuarioAdmin extends Usuario {
  activo: boolean;
  creadoEn: string;
  identificacion: string | null;
  cargo: string | null;
  dependencia: string | null;
  bloqueadoHasta: string | null;
  debeCambiarPassword: boolean;
}

// La cuenta está bloqueada por intentos fallidos si la fecha de bloqueo aún no pasa.
const estaBloqueada = (u: UsuarioAdmin) => u.bloqueadoHasta !== null && new Date(u.bloqueadoHasta) > new Date();

const ROLES: Rol[] = ['ADMINISTRADOR', 'COORDINADOR', 'TECNICO'];

interface FormProps {
  usuario?: UsuarioAdmin; // si llega, se edita; si no, se crea
  esYo: boolean;
  onGuardado: (u: UsuarioAdmin) => void;
  onCancelar: () => void;
}

// Formulario para crear (HU-02, CA1) o editar (HU-02) un usuario.
function UsuarioForm({ usuario, esYo, onGuardado, onCancelar }: FormProps) {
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

  // Genera una contraseña temporal aleatoria de 12 caracteres.
  function generarPassword() {
    const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const valores = crypto.getRandomValues(new Uint32Array(12));
    setPassword(Array.from(valores, (v) => caracteres[v % caracteres.length]).join(''));
  }

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      const perfil = {
        identificacion: identificacion.trim() || null,
        cargo: cargo.trim() || null,
        dependencia: dependencia.trim() || null,
      };
      const guardado = usuario
        ? await api<UsuarioAdmin>(`/usuarios/${usuario.id}`, {
            method: 'PATCH',
            // La contraseña solo se envía si se escribió una nueva.
            body: JSON.stringify({ nombre, correo, rol, ...perfil, ...(password ? { password } : {}) }),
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

  return (
    <Card>
      {/* "contents" hace que el form no afecte el diseño de la tarjeta */}
      <form
        className="contents"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
      >
        <CardHeader>
          <CardTitle className="text-lg font-bold">{usuario ? `Editar a ${usuario.nombre}` : 'Nuevo usuario'}</CardTitle>
          <CardDescription>
            {usuario ? 'Actualiza los datos o asigna una nueva contraseña.' : 'Crea la cuenta y comparte la contraseña temporal.'}
          </CardDescription>
        </CardHeader>

        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre completo">
            <Input required minLength={3} value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </Campo>
          <Campo etiqueta="Correo">
            <Input type="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </Campo>
          <Campo etiqueta="Rol" ayuda={esYo ? 'No puedes cambiar tu propio rol.' : undefined}>
            <SelectNativo value={rol} disabled={esYo} onChange={(e) => setRol(e.target.value as Rol)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {NOMBRE_ROL[r]}
                </option>
              ))}
            </SelectNativo>
          </Campo>
          <Campo
            etiqueta={usuario ? 'Nueva contraseña' : 'Contraseña temporal'}
            ayuda={
              usuario
                ? 'Déjala vacía para no cambiarla. Si la cambias, es temporal: el usuario deberá cambiarla al entrar.'
                : 'Mínimo 8 caracteres. Es temporal: el usuario deberá cambiarla al entrar.'
            }
          >
            <div className="flex gap-2">
              <Input
                required={!usuario}
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button type="button" variant="outline" size="lg" onClick={generarPassword}>
                <KeyRound /> Generar
              </Button>
            </div>
          </Campo>
          <Campo etiqueta="No. de identificación" opcional>
            <Input maxLength={20} value={identificacion} onChange={(e) => setIdentificacion(e.target.value)} />
          </Campo>
          <Campo etiqueta="Cargo o número de contrato" opcional>
            <Input
              maxLength={100}
              value={cargo}
              onChange={(e) => setCargo(e.target.value)}
              placeholder="Contratista / 102-2026"
            />
          </Campo>
          <Campo
            etiqueta="Dependencia"
            opcional
            className="sm:col-span-2"
            ayuda="Estos tres datos aparecen en el informe de comisión de cada visita."
          >
            <Input
              maxLength={100}
              value={dependencia}
              onChange={(e) => setDependencia(e.target.value)}
              placeholder="Subdirección de Contratos y Seguimiento"
            />
          </Campo>
          {error && (
            <div className="sm:col-span-2">
              <MensajeError>{error}</MensajeError>
            </div>
          )}
        </CardContent>

        <CardFooter className="justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button type="submit" size="lg" disabled={enviando}>
            {enviando ? 'Guardando…' : usuario ? 'Guardar cambios' : 'Crear usuario'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

export function UsuariosPage() {
  const { usuario: yo } = useAuth();
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
    try {
      const actualizado = await api<UsuarioAdmin>(`/usuarios/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !u.activo }),
      });
      guardado(actualizado, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el usuario');
    }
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo desbloquear el usuario');
    }
  }

  function guardado(u: UsuarioAdmin, cerrarFormulario = true) {
    setUsuarios((lista) => {
      const nueva = lista.some((x) => x.id === u.id) ? lista.map((x) => (x.id === u.id ? u : x)) : [...lista, u];
      return nueva.sort((a, b) => a.nombre.localeCompare(b.nombre));
    });
    if (cerrarFormulario) setFormulario(null);
  }

  return (
    <>
      <PageHeader
        titulo="Usuarios"
        descripcion="Cuentas de acceso y roles del sistema."
        acciones={
          formulario === null && (
            <Button size="lg" onClick={() => setFormulario('nuevo')}>
              <Plus /> Nuevo usuario
            </Button>
          )
        }
      />

      {formulario !== null && (
        <UsuarioForm
          key={formulario === 'nuevo' ? 'nuevo' : formulario.id}
          usuario={formulario === 'nuevo' ? undefined : formulario}
          esYo={formulario !== 'nuevo' && formulario.id === yo?.id}
          onGuardado={guardado}
          onCancelar={() => setFormulario(null)}
        />
      )}

      {error && <MensajeError>{error}</MensajeError>}

      <Card className="gap-0 py-0">
        <Table className="min-w-[680px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Nombre</TableHead>
              <TableHead>Correo</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cargando && <FilaMensaje columnas={5}>Cargando usuarios…</FilaMensaje>}
            {usuarios.map((u) => {
              const esYo = u.id === yo?.id;
              return (
                <TableRow key={u.id} className={u.activo ? '' : 'text-muted-foreground'}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="size-8">
                        <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
                          {iniciales(u.nombre)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{u.nombre}</span>
                      {esYo && <Badge variant="outline">Tú</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>{u.correo}</TableCell>
                  <TableCell>{NOMBRE_ROL[u.rol]}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <EstadoBadge tono={u.activo ? 'verde' : 'gris'}>{u.activo ? 'Activo' : 'Inactivo'}</EstadoBadge>
                      {estaBloqueada(u) && <EstadoBadge tono="rojo">Bloqueada</EstadoBadge>}
                      {u.debeCambiarPassword && <EstadoBadge tono="ambar">Contraseña temporal</EstadoBadge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {estaBloqueada(u) && (
                        <Button variant="outline" size="sm" onClick={() => void desbloquear(u)}>
                          <LockOpen /> Desbloquear
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => setFormulario(u)}>
                        <Pencil /> Editar
                      </Button>
                      {!esYo && (
                        <Button variant="ghost" size="sm" onClick={() => void cambiarEstado(u)}>
                          {u.activo ? <UserX /> : <UserCheck />}
                          {u.activo ? 'Desactivar' : 'Activar'}
                        </Button>
                      )}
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
