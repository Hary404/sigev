import { useEffect, useState } from 'react';
import { CalendarCheck, CalendarClock, ClipboardPen, type LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { AvisoDatosLocales } from '@/components/AvisoDatosLocales';
import { MensajeError } from '@/components/MensajeError';
import { PageHeader } from '@/components/PageHeader';
import { TarjetaVisita } from '@/components/TarjetaVisita';
import { useAuth } from '@/hooks/useAuth';
import { useCola } from '@/hooks/useCola';
import { guardarEnCache } from '@/lib/almacen';
import { api } from '@/lib/api';
import { obtenerConRespaldo } from '@/lib/conRespaldo';
import { hoyLocal } from '@/lib/fechas';
import type { VisitaResumen } from '@/types';

// Número pequeño de resumen en la parte superior.
function Indicador({ etiqueta, valor, icono: Icono }: { etiqueta: string; valor: number; icono: LucideIcon }) {
  return (
    <Card size="sm">
      <CardContent className="flex items-center gap-3">
        <div className="hidden size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground sm:flex">
          <Icono className="size-4.5" />
        </div>
        <div>
          <p className="font-heading text-2xl leading-none font-bold tabular-nums">{valor}</p>
          <p className="mt-1 text-xs text-muted-foreground">{etiqueta}</p>
        </div>
      </CardContent>
    </Card>
  );
}

// Un grupo de tarjetas con su título (Hoy, Próximas, Anteriores).
function Seccion({ titulo, visitas, vacio }: { titulo: string; visitas: VisitaResumen[]; vacio?: string }) {
  if (visitas.length === 0 && !vacio) return null;
  return (
    <section className="grid gap-3">
      <h2 className="text-base font-bold">
        {titulo} <span className="font-sans text-sm font-normal text-muted-foreground">({visitas.length})</span>
      </h2>
      {visitas.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{vacio}</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {visitas.map((v) => (
            <TarjetaVisita key={v.id} visita={v} />
          ))}
        </div>
      )}
    </section>
  );
}

// Descarga en segundo plano el detalle de cada visita para tenerlo sin conexión.
// Se piden una por una para no saturar una conexión débil.
async function descargarDetalles(visitas: VisitaResumen[]) {
  for (const v of visitas) {
    try {
      await guardarEnCache(`visita:${v.id}`, await api(`/visitas/${v.id}`));
    } catch {
      return; // se perdió la conexión: se intentará de nuevo la próxima vez
    }
  }
}

// Pantalla de inicio del técnico de campo.
export function MisVisitasPage() {
  const { usuario } = useAuth();
  const [visitas, setVisitas] = useState<VisitaResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);

  // La API devuelve solo las visitas del técnico (RN-02). Con conexión se guarda una copia;
  // sin conexión se usa la copia.
  const usuarioId = usuario?.id;
  const { ultimaSincronizacion } = useCola(); // recarga al terminar de sincronizar
  useEffect(() => {
    obtenerConRespaldo<VisitaResumen[]>('/visitas', `misVisitas:${usuarioId}`)
      .then((resultado) => {
        setVisitas(resultado.datos);
        setGuardadoEn(resultado.guardadoEn);
        if (resultado.guardadoEn === null) void descargarDetalles(resultado.datos);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar tus visitas'))
      .finally(() => setCargando(false));
  }, [usuarioId, ultimaSincronizacion]);

  const hoy = hoyLocal();
  const fecha = (v: VisitaResumen) => v.fechaProgramada.slice(0, 10);
  const deHoy = visitas.filter((v) => fecha(v) === hoy);
  const proximas = visitas.filter((v) => fecha(v) > hoy);
  const anteriores = visitas.filter((v) => fecha(v) < hoy).reverse(); // la más reciente primero
  const porTerminar = visitas.filter((v) => v.estado === 'EN_CURSO' || v.estado === 'PENDIENTE_SINCRONIZACION');

  const primerNombre = usuario?.nombre.split(' ')[0] ?? '';

  return (
    <>
      <PageHeader titulo={`Hola, ${primerNombre}`} descripcion="Estas son las visitas técnicas que tienes asignadas." />

      <div className="grid grid-cols-3 gap-3">
        <Indicador etiqueta="Para hoy" valor={deHoy.length} icono={CalendarCheck} />
        <Indicador etiqueta="Próximas" valor={proximas.length} icono={CalendarClock} />
        <Indicador etiqueta="Por terminar" valor={porTerminar.length} icono={ClipboardPen} />
      </div>

      {guardadoEn && <AvisoDatosLocales guardadoEn={guardadoEn} />}
      {error && <MensajeError>{error}</MensajeError>}

      {cargando ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Cargando tus visitas…</p>
      ) : (
        !error && (
          <>
            <Seccion titulo="Hoy" visitas={deHoy} vacio="No tienes visitas programadas para hoy." />
            <Seccion titulo="Próximas" visitas={proximas} vacio="No tienes visitas próximas asignadas." />
            <Seccion titulo="Anteriores" visitas={anteriores} />
          </>
        )
      )}
    </>
  );
}
