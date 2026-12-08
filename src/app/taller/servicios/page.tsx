import { requirePageAdmin } from "@/lib/taller/session";
import { listServiciosAdmin } from "@/lib/taller/repo";
import { ErrorBox } from "../_components/ui";
import { NuevoServicio, ServicioFila } from "./ServiciosControles";
import type { ServicioAdmin } from "@/lib/taller/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Servicios — Taller" };

export default async function ServiciosPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePageAdmin();
  const p = await searchParams;
  const q = (p.q ?? "").trim().toLowerCase();

  let servicios: ServicioAdmin[] = [];
  try {
    servicios = await listServiciosAdmin();
  } catch (err) {
    return <ErrorBox titulo="No se pudo cargar el catálogo de servicios" mensaje={err instanceof Error ? err.message : "Error"} />;
  }

  const categorias = [...new Set(servicios.map((s) => s.categoria).filter((c): c is string => Boolean(c)))].sort();
  const lista = q ? servicios.filter((s) => `${s.nombre} ${s.categoria ?? ""}`.toLowerCase().includes(q)) : servicios;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="page-title">Catálogo de servicios</h2>
          <p className="page-subtitle">
            {servicios.filter((s) => s.activo).length} activos. Los mecánicos ven sólo el nombre; el precio queda en la orden al cargarlo.
          </p>
        </div>
        <NuevoServicio categorias={categorias} />
      </div>

      <form action="/taller/servicios" className="card flex gap-2 p-3">
        <input type="search" name="q" defaultValue={p.q ?? ""} placeholder="Buscar servicio…" className="input min-h-11 min-w-0 flex-1" />
        <button type="submit" className="btn btn-secondary min-h-11">
          Buscar
        </button>
      </form>

      {lista.length === 0 ? (
        <div className="empty">
          <p className="font-display text-base font-semibold text-ink-900">{servicios.length === 0 ? "Todavía no hay servicios" : "Sin resultados"}</p>
          {servicios.length === 0 && <p className="text-sm text-zinc-500">Creá el primero con &ldquo;Nuevo servicio&rdquo;.</p>}
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {lista.map((s) => (
            <ServicioFila key={s.id} s={s} categorias={categorias} />
          ))}
        </ul>
      )}
    </div>
  );
}
