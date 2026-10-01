export function PanelProvisional({ titulo, descripcion }: { titulo: string; descripcion: string }) {
  return (
    <section className="rounded-xl border border-slate-300 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">{titulo}</h1>
      <p className="mt-1 text-slate-600">{descripcion}</p>
      <p className="mt-4 inline-block rounded-full border border-dashed border-slate-400 px-3 py-1 text-xs text-slate-500">
        En construcción
      </p>
    </section>
  );
}