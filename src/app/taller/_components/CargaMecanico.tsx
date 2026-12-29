"use client";

import { useOptimistic, useState, useTransition } from "react";
import { formatCantidad } from "@/lib/taller/logic";
import type { ItemMecanico, ProductoSelector, Servicio, ServicioOrdenMecanico } from "@/lib/taller/types";
import {
  agregarItemAction,
  agregarServicioOrdenAction,
  cambiarCantidadItemAction,
  cambiarCantidadServicioAction,
  quitarItemAction,
  quitarServicioOrdenAction,
  setServicioRealizadoAction,
} from "../actions";
import { Buscador, useCatalogoServicios } from "./Buscador";

type R = { ok: boolean; error?: string };
type Linea = { id: string; nombre: string; cantidad: number; unidad?: string; editable: boolean; realizado?: boolean };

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

/** Optimista: cambia al instante y vuelve atrás si el server rechaza. */
function CheckRealizado({ l }: { l: Linea }) {
  const [pending, start] = useTransition();
  const [checked, setChecked] = useOptimistic(l.realizado === true);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <label className="-my-1 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          className="h-7 w-7 cursor-pointer accent-emerald-600"
          checked={checked}
          disabled={pending || !l.editable}
          aria-label={`Realizado: ${l.nombre}`}
          onChange={(e) => {
            const valor = e.target.checked;
            setError(null);
            start(async () => {
              setChecked(valor);
              try {
                const r = await setServicioRealizadoAction(l.id, valor);
                if (!r.ok) setError(r.error);
              } catch {
                setError("No se pudo guardar. Revisá la conexión y probá de nuevo.");
              }
            });
          }}
        />
      </label>
      {error && <span className="order-last w-full text-sm text-red-600">{error}</span>}
    </>
  );
}

function LineaFila({
  l,
  pending,
  onCantidad,
  onQuitar,
}: {
  l: Linea;
  pending: boolean;
  onCantidad: (id: string, cantidad: number) => void;
  onQuitar: (id: string) => void;
}) {
  const [txt, setTxt] = useState(String(l.cantidad));
  // Si el server devuelve otra cantidad (refresh), la mostramos.
  const [base, setBase] = useState(l.cantidad);
  if (base !== l.cantidad) {
    setBase(l.cantidad);
    setTxt(String(l.cantidad));
  }
  const commit = (n: number) => {
    if (!Number.isFinite(n) || n <= 0) return setTxt(String(l.cantidad));
    setTxt(String(n));
    if (n !== l.cantidad) onCantidad(l.id, n);
  };
  const btn = "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-lg text-ink-900 disabled:opacity-40";

  return (
    <li
      className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-base text-ink-900 ${l.realizado ? "border-emerald-200 bg-emerald-50/50" : "border-zinc-100 bg-zinc-50"}`}
    >
      {l.realizado !== undefined && <CheckRealizado l={l} />}
      <span className="min-w-0 flex-1">
        {l.nombre}
        {!l.editable && <span className="text-zinc-500"> × {formatCantidad(l.cantidad, l.unidad ?? "")}</span>}
      </span>
      {l.editable && (
        <div className="flex items-center gap-1.5">
          <button type="button" className={btn} disabled={pending || l.cantidad <= 1} aria-label={`Restar ${l.nombre}`} onClick={() => commit(l.cantidad - 1)}>
            −
          </button>
          <input
            aria-label={`Cantidad de ${l.nombre}`}
            className="input min-h-11 w-20 text-center tabular-nums"
            inputMode="decimal"
            value={txt}
            disabled={pending}
            onChange={(e) => setTxt(e.target.value)}
            onBlur={() => commit(Number(txt.replace(",", ".")))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
          />
          <button type="button" className={btn} disabled={pending} aria-label={`Sumar ${l.nombre}`} onClick={() => commit(l.cantidad + 1)}>
            +
          </button>
          {l.unidad && <span className="text-sm text-zinc-500">{l.unidad}</span>}
          <button
            type="button"
            className="btn btn-ghost min-h-11 shrink-0 text-red-600"
            disabled={pending}
            aria-label={`Quitar ${l.nombre}`}
            onClick={() => window.confirm("¿Quitar de la orden?") && onQuitar(l.id)}
          >
            Quitar
          </button>
        </div>
      )}
    </li>
  );
}

function Lista({
  titulo,
  lineas,
  vacio,
  pending,
  onCantidad,
  onQuitar,
}: {
  titulo: string;
  lineas: Linea[];
  vacio: string;
  pending: boolean;
  onCantidad: (id: string, cantidad: number) => void;
  onQuitar: (id: string) => void;
}) {
  return (
    <div>
      <p className="eyebrow mb-1">{titulo}</p>
      {lineas.length === 0 ? (
        <p className="text-sm text-zinc-400">{vacio}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {lineas.map((l) => (
            <LineaFila key={l.id} l={l} pending={pending} onCantidad={onCantidad} onQuitar={onQuitar} />
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Carga de servicios y repuestos para el mecánico. Nunca recibe ni envía precios:
 * el server los resuelve del catálogo / inventario al guardar la línea.
 * `editable` viene calculado en el server: el mecánico asignado edita y quita cualquier línea antes de entregar.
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
  lineasServicio: ServicioOrdenMecanico[];
  lineasItem: ItemMecanico[];
}) {
  const { pending, error, run } = useAccion();
  const { catalogo, crear } = useCatalogoServicios(servicios);
  const [serv, setServ] = useState("");
  const [servCant, setServCant] = useState("1");
  const [prod, setProd] = useState("");
  const [prodCant, setProdCant] = useState("1");
  // Con un solo servicio alcanza con el estado de la orden: los checks aparecen desde dos.
  const conChecks = lineasServicio.length > 1;
  const realizados = lineasServicio.filter((l) => l.realizado).length;
  const seleccionado = productos.find((p) => p.id === prod);

  return (
    <div id="cargar" className="flex flex-col gap-4">
      <Lista
        titulo={conChecks ? `Servicios · ${realizados} de ${lineasServicio.length} realizados` : "Servicios"}
        vacio="Sin servicios cargados."
        pending={pending}
        lineas={lineasServicio.map((l) => ({
          id: l.id,
          nombre: l.servicio_nombre,
          cantidad: l.cantidad,
          editable: puedeCargar,
          realizado: conChecks ? l.realizado : undefined,
        }))}
        onCantidad={(id, n) => run(() => cambiarCantidadServicioAction(id, n))}
        onQuitar={(id) => run(() => quitarServicioOrdenAction(id))}
      />
      <Lista
        titulo="Repuestos e insumos"
        vacio="Sin insumos cargados."
        pending={pending}
        lineas={lineasItem.map((l) => ({ id: l.id, nombre: l.producto_nombre, cantidad: l.cantidad, unidad: l.unidad, editable: puedeCargar }))}
        onCantidad={(id, n) => run(() => cambiarCantidadItemAction(id, n))}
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
            <Buscador id="carga-servicio" opciones={catalogo} valor={serv} onElegir={setServ} onCrear={crear} placeholder="Buscá un servicio o escribí uno nuevo…" />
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
            <Buscador
              id="carga-producto"
              opciones={productos.map((p) => ({ id: p.id, nombre: p.nombre, detalle: p.unidad }))}
              valor={prod}
              onElegir={setProd}
              placeholder="Buscá un repuesto o insumo…"
            />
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
        <p className="text-sm text-zinc-500">No se puede cargar en esta orden (ya fue entregada o no sos el mecánico asignado).</p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
