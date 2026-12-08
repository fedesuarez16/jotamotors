import Link from "next/link";
import { requirePageAdmin } from "@/lib/taller/session";
import { buscarVehiculos, etiquetaVehiculo, type VehiculoConCliente } from "@/lib/taller/repo";
import { ErrorBox, Patente } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vehículos — Taller" };

export default async function VehiculosPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePageAdmin();
  const q = ((await searchParams).q ?? "").trim();
  let vehiculos: VehiculoConCliente[] = [];
  let error: string | null = null;
  try {
    vehiculos = await buscarVehiculos(q);
  } catch (err) {
    error = err instanceof Error ? err.message : "Error";
  }

  return (
    <div className="flex flex-col gap-4">
      <form action="/taller/vehiculos" className="card flex items-center gap-2 p-3">
        <input type="search" name="q" defaultValue={q} placeholder="Buscar por patente, marca, modelo o nombre del cliente…" className="input min-h-11 flex-1" />
        <button type="submit" className="btn btn-secondary min-h-11">
          Buscar
        </button>
      </form>

      {error ? (
        <ErrorBox titulo="No se pudieron cargar los vehículos" mensaje={error} />
      ) : vehiculos.length === 0 ? (
        <div className="empty">
          <p className="font-display text-base font-semibold text-ink-900">{q ? "Sin resultados" : "Sin vehículos"}</p>
          <p className="text-sm text-zinc-500">Los vehículos se registran al crear una ficha de ingreso.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {vehiculos.map((v) => (
            <li key={v.id}>
              <Link href={`/taller/vehiculos/${v.id}`} className="card flex flex-col gap-2 p-4 transition hover:border-zinc-300">
                <div className="flex items-center justify-between gap-2">
                  <Patente value={v.patente} />
                  <span className="text-xs text-zinc-500">
                    {v.ordenes_count} orden{v.ordenes_count === 1 ? "" : "es"}
                  </span>
                </div>
                <p className="font-medium text-ink-900">{etiquetaVehiculo(v) || "Sin datos"}</p>
                <p className="text-sm text-zinc-500">
                  {[v.cliente?.nombre, v.cliente?.apellido].filter(Boolean).join(" ") || "Sin cliente"}
                  {v.cliente?.telefono ? ` · ${v.cliente.telefono}` : ""}
                </p>
                {v.kilometraje != null && <p className="text-xs text-zinc-400">{v.kilometraje.toLocaleString("es-CL")} km</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
