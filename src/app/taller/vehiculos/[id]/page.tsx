import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageAdmin } from "@/lib/taller/session";
import { etiquetaVehiculo, getHistorialVehiculo, type HistorialVehiculo } from "@/lib/taller/repo";
import { numeroOrden } from "@/lib/taller/logic";
import { formatCLP } from "@/lib/cotizacion";
import { ErrorBox, EstadoOrdenBadge, Patente, fechaCorta } from "../../_components/ui";
import { VehiculoForm } from "./VehiculoForm";
import type { OrdenResumen } from "@/lib/taller/types";

export const dynamic = "force-dynamic";

function TablaHistorial({ ordenes }: { ordenes: OrdenResumen[] }) {
  if (ordenes.length === 0) return <p className="text-sm text-zinc-400">Sin órdenes.</p>;
  return (
    <ul className="divide-y divide-zinc-100">
      {ordenes.map((o) => (
        <li key={o.id}>
          <Link href={`/taller/ordenes/${o.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 hover:bg-zinc-50">
            <span className="font-medium text-brand-600">{numeroOrden(o.numero)}</span>
            <span className="text-xs text-zinc-500">{fechaCorta(o.created_at)}</span>
            <EstadoOrdenBadge estado={o.estado} />
            <span className="min-w-0 flex-1 truncate text-sm text-zinc-600">{o.problema ?? ""}</span>
            <span className="text-sm font-medium tabular-nums">{formatCLP(o.total ?? 0)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function VehiculoPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageAdmin();
  const { id } = await params;
  let h: HistorialVehiculo | null = null;
  try {
    h = await getHistorialVehiculo(id);
  } catch (err) {
    return <ErrorBox titulo="No se pudo cargar el vehículo" mensaje={err instanceof Error ? err.message : "Error"} />;
  }
  if (!h) notFound();
  const c = h.cliente;

  return (
    <div className="grid gap-5 xl:grid-cols-3">
      <div className="flex flex-col gap-5">
        <section className="card card-body flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Patente value={h.vehiculo.patente} size="lg" />
            <p className="font-display text-lg font-semibold text-ink-900">{etiquetaVehiculo(h.vehiculo) || "Vehículo"}</p>
          </div>
          <VehiculoForm vehiculo={h.vehiculo} />
        </section>
        <section className="card card-body">
          <p className="eyebrow mb-2">Cliente</p>
          {c ? (
            <dl className="flex flex-col gap-1 text-sm">
              <dt className="sr-only">Nombre</dt>
              <dd className="font-medium text-ink-900">{[c.nombre, c.apellido].filter(Boolean).join(" ") || "Sin nombre"}</dd>
              {c.rut && <dd className="text-zinc-600">RUT {c.rut}</dd>}
              {c.telefono && <dd className="text-zinc-600">{c.telefono}</dd>}
              {c.email && <dd className="text-zinc-600">{c.email}</dd>}
            </dl>
          ) : (
            <p className="text-sm text-zinc-400">Sin cliente asociado.</p>
          )}
        </section>
      </div>

      <div className="flex flex-col gap-5 xl:col-span-2">
        <section className="card">
          <div className="card-header">
            <h3 className="section-title">Historial del vehículo</h3>
            <span className="text-xs text-zinc-500">{h.ordenes.length} órdenes</span>
          </div>
          <div className="px-5 py-2">
            <TablaHistorial ordenes={h.ordenes} />
          </div>
        </section>
        {h.otrosVehiculos.length > 0 && (
          <section className="card">
            <div className="card-header">
              <h3 className="section-title">Otros vehículos del cliente</h3>
            </div>
            <div className="flex flex-col gap-4 px-5 py-3">
              {h.otrosVehiculos.map(({ vehiculo, ordenes }) => (
                <div key={vehiculo.id}>
                  <Link href={`/taller/vehiculos/${vehiculo.id}`} className="mb-1 inline-flex items-center gap-2">
                    <Patente value={vehiculo.patente} />
                    <span className="text-sm text-zinc-600">{etiquetaVehiculo(vehiculo)}</span>
                  </Link>
                  <TablaHistorial ordenes={ordenes} />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
