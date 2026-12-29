import Link from "next/link";
import { requirePageSession } from "@/lib/taller/session";
import { listTareasPanel, type GrupoTareas } from "@/lib/taller/repo";
import { etiquetaItemMecanico, mostrarMarcarTerminada, numeroOrden } from "@/lib/taller/logic";
import { MarcarTerminadaButton } from "../_components/MarcarTerminadaButton";
import { ErrorBox, EstadoOrdenBadge, Patente } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mis órdenes — Taller" };

export default async function PanelMecanicoPage() {
  const s = await requirePageSession();
  let grupos: GrupoTareas[] = [];
  try {
    grupos = await listTareasPanel(s);
  } catch (err) {
    return <ErrorBox titulo="No se pudieron cargar las órdenes" mensaje={err instanceof Error ? err.message : "Error"} />;
  }
  const abiertas = grupos.length;
  const esAdmin = s.rol === "admin";

  return (
    <div className="flex flex-col gap-5">
      <div className="page-header mb-0">
        <div>
          <h2 className="page-title">{esAdmin ? "Órdenes del taller" : `Hola, ${s.nombre.split(" ")[0]}`}</h2>
          <p className="page-subtitle">
            {abiertas === 0 ? "No hay órdenes abiertas." : `${abiertas} ${esAdmin ? "orden" : "vehículo"}${abiertas === 1 ? "" : esAdmin ? "es abiertas" : "s asignados"}`}
          </p>
        </div>
        <Link href="/taller/ingreso/nuevo" className="btn btn-primary min-h-12 text-base">
          + Nuevo ingreso
        </Link>
      </div>

      {grupos.length === 0 ? (
        <div className="empty">
          <p className="font-display text-base font-semibold text-ink-900">Sin vehículos asignados</p>
          <p className="text-sm text-zinc-500">Cuando te asignen un trabajo aparece acá.</p>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {grupos.map((g) => (
            <section key={g.orden_id} className="card overflow-hidden">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 bg-zinc-50/80 px-4 py-3">
                <div className="flex items-center gap-3">
                  <Patente value={g.patente} size="lg" />
                  <div>
                    <p className="font-medium text-ink-900">{g.vehiculo_label || "Vehículo"}</p>
                    <Link href={`/taller/ordenes/${g.orden_id}`} className="text-xs text-brand-600 hover:underline">
                      {numeroOrden(g.numero)} · ver orden
                    </Link>
                  </div>
                </div>
                <EstadoOrdenBadge estado={g.estado} />
              </header>
              <div className="flex flex-col gap-3 p-4">
                {g.problema && <p className="text-sm text-zinc-600">{g.problema}</p>}
                {esAdmin && <p className="text-xs text-zinc-500">Mecánico: {g.mecanico_nombre ?? "sin asignar"}</p>}
                {(g.items.length > 0 || g.servicios.length > 0) && (
                  <div>
                    <p className="eyebrow mb-1">Servicios e insumos</p>
                    <ul className="flex flex-wrap gap-1.5">
                      {g.servicios.map((sv) => (
                        <li key={sv.id} className={`rounded-md px-2.5 py-1 text-sm ${sv.realizado ? "bg-emerald-50 text-emerald-700" : "bg-brand-50 text-brand-700"}`}>
                          {sv.realizado && "✓ "}
                          {sv.servicio_nombre} × {sv.cantidad.toLocaleString("es-CL")}
                        </li>
                      ))}
                      {g.items.map((it) => (
                        <li key={it.id} className="rounded-md bg-zinc-100 px-2.5 py-1 text-sm text-zinc-700">
                          {etiquetaItemMecanico(it)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {g.estado !== "entregada" && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Link href={`/taller/ordenes/${g.orden_id}#cargar`} className="btn btn-secondary min-h-12 text-base">
                      Cargar servicios y repuestos
                    </Link>
                    {mostrarMarcarTerminada(g.estado) && <MarcarTerminadaButton ordenId={g.orden_id} />}
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
