import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Campo } from '@/components/Campo';
import { MensajeError } from '@/components/MensajeError';
import { SelectNativo } from '@/components/SelectNativo';
import { api } from '@/lib/api';
import { NOMBRE_ESTADO_PROYECTO, type EstadoProyecto, type Proyecto } from '@/types';

const DEPARTAMENTOS = [
  'Amazonas', 'Antioquia', 'Arauca', 'Archipiélago de San Andrés', 'Atlántico', 'Bogotá D.C.', 'Bolívar',
  'Boyacá', 'Caldas', 'Caquetá', 'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía',
  'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander', 'Putumayo', 'Quindío',
  'Risaralda', 'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada',
];

const ESTADOS = Object.keys(NOMBRE_ESTADO_PROYECTO) as EstadoProyecto[];

// Convierte el texto de una coordenada en número, o null si está vacía.
function aNumero(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');
  return limpio === '' ? null : Number(limpio);
}

interface Props {
  proyecto?: Proyecto;
  onGuardado: (proyecto: Proyecto) => void;
  onCancelar: () => void;
}

export function ProyectoForm({ proyecto, onGuardado, onCancelar }: Props) {
  const [codigo, setCodigo] = useState(proyecto?.codigo ?? '');
  const [nombre, setNombre] = useState(proyecto?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(proyecto?.descripcion ?? '');
  const [departamento, setDepartamento] = useState(proyecto?.departamento ?? '');
  const [municipio, setMunicipio] = useState(proyecto?.municipio ?? '');
  const [latitud, setLatitud] = useState(proyecto?.latitud?.toString() ?? '');
  const [longitud, setLongitud] = useState(proyecto?.longitud?.toString() ?? '');
  const [estado, setEstado] = useState<EstadoProyecto>(proyecto?.estado ?? 'EN_EJECUCION');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    setError(null);
    const lat = aNumero(latitud);
    const lon = aNumero(longitud);
    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      setError('Las coordenadas deben ser números, por ejemplo 5.7106 y -77.2706.');
      return;
    }

    setEnviando(true);
    try {
      const cuerpo = JSON.stringify({
        codigo,
        nombre,
        descripcion: descripcion.trim() || null,
        departamento,
        municipio,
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
          <CardTitle className="text-lg font-bold">
            {proyecto ? `Editar ${proyecto.codigo}` : 'Nuevo proyecto de referencia'}
          </CardTitle>
          <CardDescription>Datos básicos y ubicación del proyecto energético.</CardDescription>
        </CardHeader>

        <CardContent className="grid gap-4 sm:grid-cols-2">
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
          <Campo etiqueta="Departamento">
            <Input required list="departamentos" value={departamento} onChange={(e) => setDepartamento(e.target.value)} />
            <datalist id="departamentos">
              {DEPARTAMENTOS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Campo>
          <Campo etiqueta="Municipio">
            <Input required value={municipio} onChange={(e) => setMunicipio(e.target.value)} />
          </Campo>
          <Campo etiqueta="Latitud" opcional>
            <Input inputMode="decimal" placeholder="5.7106" value={latitud} onChange={(e) => setLatitud(e.target.value)} />
          </Campo>
          <Campo etiqueta="Longitud" opcional>
            <Input inputMode="decimal" placeholder="-77.2706" value={longitud} onChange={(e) => setLongitud(e.target.value)} />
          </Campo>
          <Campo etiqueta="Descripción" opcional className="sm:col-span-2">
            <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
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
            {enviando ? 'Guardando…' : 'Guardar'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
