"use client";

import { useState, useTransition } from "react";
import { formatCantidad } from "@/lib/taller/logic";
import type { ItemMecanico, ProductoSelector, Servicio, ServicioOrdenMecanico } from "@/lib/taller/types";
import { agregarItemAction, agregarServicioOrdenAction, quitarItemAction, quitarServicioOrdenAction } from "../actions";

type R = { ok: boolean; error?: string };
type Linea = { id: string; etiqueta: string; quitable: boolean };

function useAccion() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<R>, onOk?: () => void) => {
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Error");
      else onOk?.();
    });
  };
  return { pending, error, run };
}

function Lista({ titulo, lineas, vacio, pending, onQuitar }: { titulo: string; lineas: Linea[]; vacio: string; pending: boolean; onQuitar: (id: string) => void }) {
  return (
    <div>
      <p className="eyebrow mb-1">{titulo}</p>
      {lineas.length === 0 ? (
        <p className="text-sm text-zinc-400">{vacio}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {lineas.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2 text-base text-ink-900">
              <span className="min-w-0">{l.etiqueta}</span>
              {l.quitable && (
                <button
                  type="button"
                  className="btn btn-ghost min-h-11 shrink-0 text-red-600"
                  disabled={pending}
                  aria-label={`Quitar ${l.etiqueta}`}
                  onClick={() => window.confirm("¿Quitar de la orden?") && onQuitar(l.id)}
                >
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Carga de servicios y repuestos para el mecánico. Nunca recibe ni envía precios:
 * el server los resuelve del catálogo / inventario al guardar la línea.
 * `quitable` ya viene calculado en el server (sólo lo que cargó este mecánico).
 */
export function CargaMecanico({
  ordenId,
  puedeCargar,
  servicios,
  productos,
  lineasServicio,
  lineasItem,
}: {
  ordenId: string;
  puedeCargar: boolean;
  servicios: Servicio[];
  productos: ProductoSelector[];
  lineasServicio: (ServicioOrdenMecanico & { quitable: boolean })[];
  lineasItem: (ItemMecanico & { quitable: boolean })[];
}) {
  const { pending, error, run } = useAccion();
  const [serv, setServ] = useState("");
  const [servCant, setServCant] = useState("1");
  const [prod, setProd] = useState("");
  const [prodCant, setProdCant] = useState("1");
  const seleccionado = productos.find((p) => p.id === prod);

  return (
    <div id="cargar" className="flex flex-col gap-4">
      <Lista
        titulo="Servicios"
        vacio="Sin servicios cargados."
        pending={pending}
        lineas={lineasServicio.map((l) => ({ id: l.id, etiqueta: `${l.servicio_nombre} × ${l.cantidad.toLocaleString("es-CL")}`, quitable: l.quitable }))}
        onQuitar={(id) => run(() => quitarServicioOrdenAction(id))}
      />
      <Lista
        titulo="Repuestos e insumos"
        vacio="Sin insumos cargados."
        pending={pending}
        lineas={lineasItem.map((l) => ({ id: l.id, etiqueta: `${l.producto_nombre} – ${formatCantidad(l.cantidad, l.unidad)}`, quitable: l.quitable }))}
        onQuitar={(id) => run(() => quitarItemAction(id))}
      />

      {puedeCargar ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <form
            className="flex flex-col gap-2 rounded-lg border border-dashed border-zinc-300 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => agregarServicioOrdenAction(ordenId, serv, servCant), () => {
                setServ("");
                setServCant("1");
              });
            }}
          >
            <label className="label" htmlFor="carga-servicio">Servicio realizado</label>
            <select id="carga-servicio" className="input min-h-12 text-base" value={serv} onChange={(e) => setServ(e.target.value)}>
              <option value="">Elegí un servicio…</option>
              {servicios.map((sv) => (
                <option key={sv.id} value={sv.id}>
                  {sv.nombre}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-[6rem_1fr] gap-2">
              <input aria-label="Cantidad de servicio" className="input min-h-12 text-base" inputMode="decimal" value={servCant} onChange={(e) => setServCant(e.target.value)} />
              <button type="submit" className="btn btn-primary min-h-12 text-base" disabled={pending || !serv}>
                Agregar servicio
              </button>
            </div>
          </form>

          <form
            className="flex flex-col gap-2 rounded-lg border border-dashed border-zinc-300 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => agregarItemAction(ordenId, prod, prodCant), () => {
                setProd("");
                setProdCant("1");
              });
            }}
          >
            <label className="label" htmlFor="carga-producto">Repuesto o insumo usado</label>
            <select id="carga-producto" className="input min-h-12 text-base" value={prod} onChange={(e) => setProd(e.target.value)}>
              <option value="">Elegí un producto…</option>
              {productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({p.unidad})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-[6rem_1fr] gap-2">
              <input
                aria-label={seleccionado ? `Cantidad en ${seleccionado.unidad}` : "Cantidad de producto"}
                className="input min-h-12 text-base"
                inputMode="decimal"
                value={prodCant}
                onChange={(e) => setProdCant(e.target.value)}
              />
              <button type="submit" className="btn btn-primary min-h-12 text-base" disabled={pending || !prod}>
                Agregar repuesto
              </button>
            </div>
          </form>
        </div>
      ) : (
        <p className="text-sm text-zinc-500">No se puede cargar en esta orden (ya fue entregada o no tenés tareas en ella).</p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
