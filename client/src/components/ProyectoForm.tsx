import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Campo } from '@/components/Campo';
import { MensajeError } from '@/components/MensajeError';
import { SelectNativo } from '@/components/SelectNativo';
import { api } from '@/lib/api';
import { NOMBRE_ESTADO_PROYECTO, type EstadoProyecto, type LugarDivipola, type Proyecto } from '@/types';

const ESTADOS = Object.keys(NOMBRE_ESTADO_PROYECTO) as EstadoProyecto[];

// Convierte el texto de una coordenada en número, o null si está vacía.
function aNumero(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');
  return limpio === '' ? null : Number(limpio);
}

// Para comparar nombres sin importar tildes ni mayúsculas ("Choco" = "Chocó").
const igual = (a: string, b: string) =>
  a.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim() ===
  b.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const esCabecera = (c: LugarDivipola) => c.codigo.endsWith('000');

interface Props {
  proyecto?: Proyecto;
  onGuardado: (proyecto: Proyecto) => void;
  onCancelar: () => void;
}

export function ProyectoForm({ proyecto, onGuardado, onCancelar }: Props) {
  const [codigo, setCodigo] = useState(proyecto?.codigo ?? '');
  const [nombre, setNombre] = useState(proyecto?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(proyecto?.descripcion ?? '');
  const [latitud, setLatitud] = useState(proyecto?.latitud?.toString() ?? '');
  const [longitud, setLongitud] = useState(proyecto?.longitud?.toString() ?? '');
  const [estado, setEstado] = useState<EstadoProyecto>(proyecto?.estado ?? 'EN_EJECUCION');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Ubicación con la DIVIPOLA (si está cargada) o escrita a mano (si no).
  const [divipola, setDivipola] = useState<boolean | null>(null); // null: consultando
  const [departamentos, setDepartamentos] = useState<LugarDivipola[]>([]);
  const [municipios, setMunicipios] = useState<LugarDivipola[]>([]);
  const [centros, setCentros] = useState<LugarDivipola[]>([]);
  const [depCodigo, setDepCodigo] = useState('');
  const [munCodigo, setMunCodigo] = useState('');
  const [cpCodigo, setCpCodigo] = useState('');
  const [origenCoordenadas, setOrigenCoordenadas] = useState<string | null>(null);
  // Texto libre (solo si la DIVIPOLA no está cargada)
  const [departamentoTexto, setDepartamentoTexto] = useState(proyecto?.departamento ?? '');
  const [municipioTexto, setMunicipioTexto] = useState(proyecto?.municipio ?? '');
  const [centroTexto, setCentroTexto] = useState(proyecto?.centroPoblado ?? '');

  // ¿Está cargada la DIVIPOLA? Si sí, trae los departamentos y ubica el del proyecto que se edita.
  useEffect(() => {
    api<{ cargada: boolean }>('/territorio/estado')
      .then(async ({ cargada }) => {
        setDivipola(cargada);
        if (!cargada) return;
        const lista = await api<LugarDivipola[]>('/territorio/departamentos');
        setDepartamentos(lista);
        if (proyecto) {
          const porCodigo = proyecto.codigoDivipola?.slice(0, 2);
          const dep = lista.find((d) => d.codigo === porCodigo) ?? lista.find((d) => igual(d.nombre, proyecto.departamento));
          if (dep) setDepCodigo(dep.codigo);
        }
      })
      .catch(() => setDivipola(false));
  }, [proyecto]);

  // Municipios del departamento elegido.
  useEffect(() => {
    if (!depCodigo) return;
    api<LugarDivipola[]>(`/territorio/municipios?departamento=${depCodigo}`)
      .then((lista) => {
        setMunicipios(lista);
        if (proyecto && !munCodigo) {
          const porCodigo = proyecto.codigoDivipola?.slice(0, 5);
          const mun = lista.find((m) => m.codigo === porCodigo) ?? lista.find((m) => igual(m.nombre, proyecto.municipio));
          if (mun) setMunCodigo(mun.codigo);
        }
      })
      .catch(() => setMunicipios([]));
    // munCodigo solo se usa para no pisar una selección hecha por la persona
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depCodigo, proyecto]);

  // Centros poblados del municipio elegido.
  useEffect(() => {
    if (!munCodigo) return;
    api<LugarDivipola[]>(`/territorio/centros-poblados?municipio=${munCodigo}`)
      .then((lista) => {
        setCentros(lista);
        if (proyecto && !cpCodigo) {
          const cp =
            lista.find((c) => c.codigo === proyecto.codigoDivipola) ??
            (proyecto.centroPoblado ? lista.find((c) => igual(c.nombre, proyecto.centroPoblado!)) : lista.find(esCabecera));
          if (cp) setCpCodigo(cp.codigo);
        } else if (!cpCodigo) {
          const cabecera = lista.find(esCabecera);
          if (cabecera) setCpCodigo(cabecera.codigo);
        }
      })
      .catch(() => setCentros([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [munCodigo, proyecto]);

  // Al elegir un lugar se proponen sus coordenadas (se pueden ajustar a mano).
  function ponerCoordenadas(lugar: LugarDivipola | undefined, origen: string) {
    if (lugar?.latitud == null || lugar.longitud == null) return;
    setLatitud(String(lugar.latitud));
    setLongitud(String(lugar.longitud));
    setOrigenCoordenadas(origen);
  }

  function elegirDepartamento(codigo: string) {
    setDepCodigo(codigo);
    setMunicipios([]);
    setMunCodigo('');
    setCentros([]);
    setCpCodigo('');
  }
  function elegirMunicipio(codigo: string) {
    setMunCodigo(codigo);
    setCentros([]);
    setCpCodigo('');
    const mun = municipios.find((m) => m.codigo === codigo);
    ponerCoordenadas(mun, `cabecera municipal de ${mun?.nombre ?? ''}`);
  }
  function elegirCentro(codigo: string) {
    setCpCodigo(codigo);
    const cp = centros.find((c) => c.codigo === codigo);
    ponerCoordenadas(cp, cp && esCabecera(cp) ? 'cabecera municipal' : `centro poblado ${cp?.nombre ?? ''}`);
  }

  async function enviar() {
    setError(null);
    const lat = aNumero(latitud);
    const lon = aNumero(longitud);
    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      setError('Las coordenadas deben ser números, por ejemplo 5.7106 y -77.2706.');
      return;
    }

    // Ubicación que se guarda
    let ubicacion: { departamento: string; municipio: string; centroPoblado: string | null; codigoDivipola: string | null };
    if (divipola) {
      const dep = departamentos.find((d) => d.codigo === depCodigo);
      const mun = municipios.find((m) => m.codigo === munCodigo);
      const cp = centros.find((c) => c.codigo === cpCodigo);
      if (!dep || !mun) {
        setError('Elige el departamento y el municipio.');
        return;
      }
      ubicacion = {
        departamento: dep.nombre,
        municipio: mun.nombre,
        centroPoblado: cp && !esCabecera(cp) ? cp.nombre : null,
        codigoDivipola: cp?.codigo ?? mun.codigo,
      };
    } else {
      ubicacion = {
        departamento: departamentoTexto,
        municipio: municipioTexto,
        centroPoblado: centroTexto.trim() || null,
        codigoDivipola: null,
      };
    }

    setEnviando(true);
    try {
      const cuerpo = JSON.stringify({
        codigo,
        nombre,
        descripcion: descripcion.trim() || null,
        ...ubicacion,
        latitud: lat,
        longitud: lon,
        estado,
      });
      const guardado = proyecto
        ? await api<Proyecto>(`/proyectos/${proyecto.id}`, { method: 'PATCH', body: cuerpo })
        : await api<Proyecto>('/proyectos', { method: 'POST', body: cuerpo });
      onGuardado(guardado);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el proyecto');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Card>
      <form
        className="contents"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
      >
        <CardHeader>
          <CardTitle className="text-lg font-bold">{proyecto ? `Editar ${proyecto.codigo}` : 'Nuevo proyecto'}</CardTitle>
          <CardDescription>Datos básicos y ubicación del proyecto energético.</CardDescription>
        </CardHeader>

        <CardContent className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Código" ayuda="Letras mayúsculas, números y guiones.">
              <Input required placeholder="PRY-040" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            </Campo>
            <Campo etiqueta="Estado">
              <SelectNativo value={estado} onChange={(e) => setEstado(e.target.value as EstadoProyecto)}>
                {ESTADOS.map((e) => (
                  <option key={e} value={e}>
                    {NOMBRE_ESTADO_PROYECTO[e]}
                  </option>
                ))}
              </SelectNativo>
            </Campo>
            <Campo etiqueta="Nombre" className="sm:col-span-2">
              <Input required minLength={3} value={nombre} onChange={(e) => setNombre(e.target.value)} />
            </Campo>
          </div>

          {/* Ubicación */}
          <fieldset className="grid gap-4 border-t pt-5">
            <legend className="float-left mb-1 w-full">
              <span className="block text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Ubicación</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {divipola
                  ? 'Según la división político-administrativa oficial del DANE (DIVIPOLA).'
                  : divipola === false
                    ? 'Escríbela a mano. Para elegirla de la lista oficial, carga la DIVIPOLA en el servidor (npm run divipola).'
                    : 'Cargando la lista de departamentos…'}
              </span>
            </legend>

            {divipola ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <Campo etiqueta="Departamento">
                  <SelectNativo required value={depCodigo} onChange={(e) => elegirDepartamento(e.target.value)}>
                    <option value="">Elige…</option>
                    {departamentos.map((d) => (
                      <option key={d.codigo} value={d.codigo}>
                        {d.nombre}
                      </option>
                    ))}
                  </SelectNativo>
                </Campo>
                <Campo etiqueta="Municipio">
                  <SelectNativo required disabled={!depCodigo} value={munCodigo} onChange={(e) => elegirMunicipio(e.target.value)}>
                    <option value="">{depCodigo ? 'Elige…' : 'Primero el departamento'}</option>
                    {municipios.map((m) => (
                      <option key={m.codigo} value={m.codigo}>
                        {m.nombre}
                      </option>
                    ))}
                  </SelectNativo>
                </Campo>
                <Campo etiqueta="Centro poblado" ayuda={munCodigo ? `${centros.length} en el municipio` : undefined}>
                  <SelectNativo disabled={!munCodigo} value={cpCodigo} onChange={(e) => elegirCentro(e.target.value)}>
                    {!munCodigo && <option value="">Primero el municipio</option>}
                    {centros.map((c) => (
                      <option key={c.codigo} value={c.codigo}>
                        {esCabecera(c) ? `Cabecera municipal (${c.nombre})` : `${c.nombre}${c.tipo ? ` · ${c.tipo.toLowerCase()}` : ''}`}
                      </option>
                    ))}
                  </SelectNativo>
                </Campo>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                <Campo etiqueta="Departamento">
                  <Input required disabled={divipola === null} value={departamentoTexto} onChange={(e) => setDepartamentoTexto(e.target.value)} />
                </Campo>
                <Campo etiqueta="Municipio">
                  <Input required disabled={divipola === null} value={municipioTexto} onChange={(e) => setMunicipioTexto(e.target.value)} />
                </Campo>
                <Campo etiqueta="Centro poblado" opcional>
                  <Input
                    disabled={divipola === null}
                    placeholder="Corregimiento o vereda"
                    value={centroTexto}
                    onChange={(e) => setCentroTexto(e.target.value)}
                  />
                </Campo>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Latitud" opcional>
                <Input
                  inputMode="decimal"
                  placeholder="5.7106"
                  value={latitud}
                  onChange={(e) => {
                    setLatitud(e.target.value);
                    setOrigenCoordenadas(null);
                  }}
                />
              </Campo>
              <Campo etiqueta="Longitud" opcional>
                <Input
                  inputMode="decimal"
                  placeholder="-77.2706"
                  value={longitud}
                  onChange={(e) => {
                    setLongitud(e.target.value);
                    setOrigenCoordenadas(null);
                  }}
                />
              </Campo>
            </div>
            {origenCoordenadas && (
              <p className="-mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
                <MapPin className="mt-px size-3.5 shrink-0 text-primary" />
                Coordenadas de la {origenCoordenadas} según el DANE. Si el proyecto está en otro punto, ajústalas.
              </p>
            )}
          </fieldset>

          <Campo etiqueta="Descripción" opcional>
            <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          </Campo>
          {error && <MensajeError>{error}</MensajeError>}
        </CardContent>

        <CardFooter className="justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button type="submit" size="lg" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Guardar'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
