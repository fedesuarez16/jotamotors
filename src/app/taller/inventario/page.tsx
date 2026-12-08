import Link from "next/link";
import { requirePageAdmin } from "@/lib/taller/session";
import { listMovimientos, listProductosAdmin } from "@/lib/taller/repo";
import { CATEGORIAS, bajoStock, formatCantidad } from "@/lib/taller/logic";
import { formatCLP } from "@/lib/cotizacion";
import { ErrorBox, fechaHora } from "../_components/ui";
import { NuevoProducto, ProductoFila } from "./InventarioControles";
import type { MovimientoStock, ProductoAdmin } from "@/lib/taller/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inventario — Taller" };

const VISTAS = [
  { value: "todos", label: "Productos" },
  { value: "reponer", label: "A reponer" },
  { value: "movimientos", label: "Movimientos" },
];

const TIPO_MOV: Record<MovimientoStock["tipo"], string> = {
  entrada: "Entrada",
  salida: "Uso en OT",
  devolucion: "Devolución",
  ajuste: "Ajuste",
};

export default async function InventarioPage({ searchParams }: { searchParams: Promise<{ vista?: string; cat?: string; q?: string }> }) {
  await requirePageAdmin();
  const p = await searchParams;
  const vista = VISTAS.some((v) => v.value === p.vista) ? p.vista! : "todos";
  const q = (p.q ?? "").trim().toLowerCase();

  let productos: ProductoAdmin[] = [];
  let movimientos: MovimientoStock[] = [];
  try {
    [productos, movimientos] = await Promise.all([listProductosAdmin(), vista === "movimientos" ? listMovimientos(60) : Promise.resolve([])]);
  } catch (err) {
    return <ErrorBox titulo="No se pudo cargar el inventario" mensaje={err instanceof Error ? err.message : "Error"} />;
  }

  const bajos = productos.filter((x) => x.activo && bajoStock(x));
  let lista = vista === "reponer" ? bajos : productos;
  if (p.cat) lista = lista.filter((x) => x.categoria === p.cat);
  if (q) lista = lista.filter((x) => x.nombre.toLowerCase().includes(q));
  const valorStock = productos.reduce((acc, x) => acc + x.stock * x.precio_costo, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="eyebrow">Productos activos</p>
          <p className="font-display text-2xl font-semibold text-ink-900">{productos.filter((x) => x.activo).length}</p>
        </div>
        <div className={`card p-4 ${bajos.length ? "border-red-200 bg-red-50" : ""}`}>
          <p className="eyebrow">Bajo mínimo</p>
          <p className={`font-display text-2xl font-semibold ${bajos.length ? "text-m-red" : "text-ink-900"}`}>{bajos.length}</p>
        </div>
        <div className="card p-4">
          <p className="eyebrow">Valor del stock (costo)</p>
          <p className="font-display text-2xl font-semibold text-ink-900">{formatCLP(valorStock)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {VISTAS.map((v) => (
            <Link key={v.value} href={`/taller/inventario?vista=${v.value}`} className={`chip ${vista === v.value ? "chip-active" : ""}`}>
              {v.label}
              {v.value === "reponer" && bajos.length > 0 && <span className="rounded-full bg-m-red px-1.5 text-[10px] font-bold text-white">{bajos.length}</span>}
            </Link>
          ))}
        </div>
        <NuevoProducto />
      </div>

      {vista === "movimientos" ? (
        movimientos.length === 0 ? (
          <div className="empty">
            <p className="text-sm text-zinc-500">Sin movimientos.</p>
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Producto</th>
                  <th>Tipo</th>
                  <th className="text-right">Cantidad</th>
                  <th className="text-right">Costo unit.</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {movimientos.map((m) => (
                  <tr key={m.id}>
                    <td className="text-xs whitespace-nowrap">{fechaHora(m.created_at)}</td>
                    <td className="font-medium text-ink-900">{m.producto_nombre}</td>
                    <td className="text-xs">{TIPO_MOV[m.tipo]}</td>
                    <td className={`text-right tabular-nums ${m.cantidad < 0 ? "text-m-red" : "text-emerald-700"}`}>
                      {m.cantidad > 0 ? "+" : ""}
                      {m.cantidad.toLocaleString("es-CL")}
                    </td>
                    <td className="text-right tabular-nums">{m.costo_unitario != null ? formatCLP(m.costo_unitario) : "—"}</td>
                    <td className="text-xs text-zinc-500">
                      {m.orden_id ? (
                        <Link href={`/taller/ordenes/${m.orden_id}`} className="text-brand-600 hover:underline">
                          Ver orden
                        </Link>
                      ) : (
                        [m.proveedor, m.nota, m.created_by_nombre].filter(Boolean).join(" · ") || "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <>
          <form action="/taller/inventario" className="card flex flex-wrap gap-2 p-3">
            <input type="hidden" name="vista" value={vista} />
            <input type="search" name="q" defaultValue={p.q ?? ""} placeholder="Buscar producto…" className="input min-h-11 min-w-0 flex-1" />
            <select name="cat" defaultValue={p.cat ?? ""} className="input min-h-11 w-auto">
              <option value="">Todas las categorías</option>
              {CATEGORIAS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-secondary min-h-11">
              Filtrar
            </button>
          </form>

          {vista === "reponer" && bajos.length > 0 && (
            <div className="alert-info">
              Lista de reposición: comprá al menos hasta el mínimo.{" "}
              {bajos.map((b) => `${b.nombre}: faltan ${formatCantidad(Math.max(0, b.stock_minimo - b.stock) || b.stock_minimo, b.unidad)}`).join(" · ")}
            </div>
          )}

          {lista.length === 0 ? (
            <div className="empty">
              <p className="font-display text-base font-semibold text-ink-900">{vista === "reponer" ? "Nada para reponer 🎉" : "Sin productos"}</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {lista.map((x) => (
                <ProductoFila key={x.id} p={x} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
