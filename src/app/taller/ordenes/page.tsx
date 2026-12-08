import Link from "next/link";
import { requirePageAdmin } from "@/lib/taller/session";
import { listMecanicosActivos, listOrdenes, listUsuarios } from "@/lib/taller/repo";
import { ESTADOS_ORDEN, ESTADO_ORDEN_LABEL, numeroOrden, parseEstadoOrden } from "@/lib/taller/logic";
import { formatCLP } from "@/lib/cotizacion";
import { ErrorBox, EstadoOrdenBadge, Patente, Progreso, fechaCorta } from "../_components/ui";
import type { OrdenResumen } from "@/lib/taller/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Órdenes — Taller" };

interface PageProps {
  searchParams: Promise<{ estado?: string; desde?: string; hasta?: string; mecanico?: string; patente?: string }>;
}

export default async function OrdenesPage({ searchParams }: PageProps) {
  await requirePageAdmin();
  const p = await searchParams;
  const filtros = {
    estado: parseEstadoOrden(p.estado),
    desde: p.desde ?? null,
    hasta: p.hasta ?? null,
    mecanico: p.mecanico ?? null,
    patente: p.patente ?? null,
  };

  let ordenes: OrdenResumen[] = [];
  let mecanicos: { id: string; nombre: string }[] = [];
  let error: string | null = null;
  try {
    const [o, activos, todos] = await Promise.all([listOrdenes(filtros), listMecanicosActivos(), listUsuarios()]);
    ordenes = o;
    // Incluye mecánicos dados de baja para poder ver su historial.
    mecanicos = todos.filter((u) => u.rol === "mecanico").map((u) => ({ id: u.id, nombre: u.activo ? u.nombre : `${u.nombre} (baja)` }));
    if (mecanicos.length === 0) mecanicos = activos;
  } catch (err) {
    error = err instanceof Error ? err.message : "Error";
  }
  const hayFiltros = Object.values(filtros).some(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <form action="/taller/ordenes" className="card grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto] lg:items-end">
        <div>
          <label className="label" htmlFor="f-patente">Patente</label>
          <input id="f-patente" name="patente" defaultValue={p.patente ?? ""} className="input uppercase" placeholder="ABCD12" />
        </div>
        <div>
          <label className="label" htmlFor="f-estado">Estado</label>
          <select id="f-estado" name="estado" defaultValue={filtros.estado ?? ""} className="input">
            <option value="">Todos</option>
            {ESTADOS_ORDEN.map((e) => (
              <option key={e} value={e}>
                {ESTADO_ORDEN_LABEL[e]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-mec">Mecánico</label>
          <select id="f-mec" name="mecanico" defaultValue={p.mecanico ?? ""} className="input">
            <option value="">Todos</option>
            {mecanicos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-desde">Desde</label>
          <input id="f-desde" type="date" name="desde" defaultValue={p.desde ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="f-hasta">Hasta</label>
          <input id="f-hasta" type="date" name="hasta" defaultValue={p.hasta ?? ""} className="input" />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary flex-1">
            Filtrar
          </button>
          {hayFiltros && (
            <Link href="/taller/ordenes" className="btn btn-ghost">
              Limpiar
            </Link>
          )}
        </div>
      </form>

      {error ? (
        <ErrorBox titulo="No se pudieron cargar las órdenes" mensaje={error} />
      ) : ordenes.length === 0 ? (
        <div className="empty">
          <p className="font-display text-base font-semibold text-ink-900">{hayFiltros ? "Sin resultados" : "Sin órdenes"}</p>
          <p className="text-sm text-zinc-500">{hayFiltros ? "Probá con otros filtros." : "Creá un ingreso para empezar."}</p>
        </div>
      ) : (
        <>
          {/* Mobile: tarjetas */}
          <ul className="space-y-3 md:hidden">
            {ordenes.map((o) => (
              <li key={o.id}>
                <Link href={`/taller/ordenes/${o.id}`} className="card flex flex-col gap-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Patente value={o.patente} />
                    <EstadoOrdenBadge estado={o.estado} />
                  </div>
                  <p className="text-sm font-medium text-ink-900">
                    {numeroOrden(o.numero)} · {o.vehiculo_label}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {fechaCorta(o.created_at)} · {o.cliente_nombre ?? "Sin cliente"} · 🔧 {o.mecanicos.join(", ") || "—"}
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1">{o.progreso.total > 0 && <Progreso {...o.progreso} />}</div>
                    <span className="text-sm font-semibold tabular-nums">{formatCLP(o.total ?? 0)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* Tablet / desktop: tabla */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="table">
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Patente</th>
                  <th>Vehículo / cliente</th>
                  <th>Estado</th>
                  <th>Mecánicos</th>
                  <th>Progreso</th>
                  <th>Ingreso</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {ordenes.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/taller/ordenes/${o.id}`} className="font-medium text-brand-600 hover:underline">
                        {numeroOrden(o.numero)}
                      </Link>
                    </td>
                    <td>
                      <Patente value={o.patente} />
                    </td>
                    <td>
                      <span className="block text-sm text-ink-900">{o.vehiculo_label || "—"}</span>
                      <span className="text-xs text-zinc-500">{o.cliente_nombre ?? "Sin cliente"}</span>
                    </td>
                    <td>
                      <EstadoOrdenBadge estado={o.estado} />
                    </td>
                    <td className="text-xs">{o.mecanicos.join(", ") || "—"}</td>
                    <td className="w-32">{o.progreso.total > 0 ? <Progreso {...o.progreso} /> : <span className="text-xs text-zinc-400">—</span>}</td>
                    <td className="text-xs whitespace-nowrap">{fechaCorta(o.created_at)}</td>
                    <td className="text-right font-medium tabular-nums">{formatCLP(o.total ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500">{ordenes.length} órdenes{ordenes.length === 200 ? " (máximo 200: usá los filtros)" : ""}</p>
        </>
      )}
    </div>
  );
}
