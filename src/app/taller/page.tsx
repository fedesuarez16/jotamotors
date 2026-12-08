import Link from "next/link";
import { requirePageAdmin } from "@/lib/taller/session";
import { listOrdenesKanban, listStockBajo } from "@/lib/taller/repo";
import { ESTADOS_ORDEN, ESTADO_ORDEN_LABEL, formatCantidad, numeroOrden } from "@/lib/taller/logic";
import { formatCLP } from "@/lib/cotizacion";
import { KanbanEstadoSelect } from "./_components/KanbanEstadoSelect";
import { ErrorBox, Patente, Progreso } from "./_components/ui";
import type { OrdenResumen, Producto } from "@/lib/taller/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Taller — Jotamotors CRM" };

const COL_ACCENT: Record<string, string> = {
  ingresada: "bg-zinc-400",
  diagnostico: "bg-amber-500",
  reparacion: "bg-brand-500",
  terminada: "bg-emerald-500",
  entregada: "bg-ink-900",
};

export default async function TallerPage() {
  await requirePageAdmin();
  let ordenes: OrdenResumen[] = [];
  let bajos: Producto[] = [];
  try {
    [ordenes, bajos] = await Promise.all([listOrdenesKanban(), listStockBajo()]);
  } catch (err) {
    return <ErrorBox titulo="No se pudo cargar el taller" mensaje={err instanceof Error ? err.message : "Error"} />;
  }

  return (
    <div className="flex flex-col gap-5">
      {bajos.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-red-800">
              ⚠ {bajos.length} producto{bajos.length === 1 ? "" : "s"} con stock bajo el mínimo
            </p>
            <p className="text-xs text-red-700">
              {bajos.slice(0, 5).map((p) => `${p.nombre} (${formatCantidad(p.stock, p.unidad)})`).join(" · ")}
              {bajos.length > 5 ? " …" : ""}
            </p>
          </div>
          <Link href="/taller/inventario?vista=reponer" className="btn btn-danger shrink-0">
            Ver lista de reposición
          </Link>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">{ordenes.filter((o) => o.estado !== "entregada").length} vehículos en el taller</p>
        <div className="flex gap-2">
          <Link href="/taller/ingreso/nuevo?tipo=rapido" className="btn btn-secondary">
            Ingreso rápido
          </Link>
          <Link href="/taller/ingreso/nuevo?tipo=completo" className="btn btn-primary">
            Ingreso completo
          </Link>
        </div>
      </div>

      {/* Kanban: scroll horizontal en tablet/celular, 5 columnas en pantallas anchas */}
      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <div className="grid min-w-[1100px] grid-cols-5 gap-3 2xl:min-w-0">
          {ESTADOS_ORDEN.map((estado) => {
            const col = ordenes.filter((o) => o.estado === estado);
            return (
              <section key={estado} className="flex min-w-0 flex-col rounded-xl bg-zinc-100/80 p-2">
                <header className="mb-2 flex items-center gap-2 px-1.5 pt-1">
                  <span className={`h-2.5 w-2.5 rounded-full ${COL_ACCENT[estado]}`} />
                  <h3 className="font-display text-sm font-semibold text-ink-900">{ESTADO_ORDEN_LABEL[estado]}</h3>
                  <span className="ml-auto text-xs tabular-nums text-zinc-500">{col.length}</span>
                </header>
                <ul className="flex flex-col gap-2">
                  {col.length === 0 && <li className="px-2 py-6 text-center text-xs text-zinc-400">—</li>}
                  {col.map((o) => (
                    <li key={o.id} className="card flex flex-col gap-2 p-3">
                      <Link href={`/taller/ordenes/${o.id}`} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Patente value={o.patente} />
                          <span className="text-[11px] text-zinc-400">{numeroOrden(o.numero)}</span>
                        </div>
                        <p className="truncate text-sm font-medium text-ink-900">{o.vehiculo_label || "Vehículo"}</p>
                        {o.cliente_nombre && <p className="truncate text-xs text-zinc-500">{o.cliente_nombre}</p>}
                        {o.problema && <p className="line-clamp-2 text-xs text-zinc-600">{o.problema}</p>}
                        <p className="truncate text-xs text-zinc-500">🔧 {o.mecanicos.length ? o.mecanicos.join(", ") : "Sin asignar"}</p>
                        {o.progreso.total > 0 && <Progreso {...o.progreso} />}
                        {o.total !== undefined && <p className="text-right text-xs font-semibold tabular-nums text-ink-900">{formatCLP(o.total)}</p>}
                      </Link>
                      <KanbanEstadoSelect ordenId={o.id} estado={o.estado} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
