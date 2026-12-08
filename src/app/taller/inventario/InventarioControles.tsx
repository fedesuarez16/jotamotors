"use client";

import { useState, useTransition } from "react";
import { formatCLP } from "@/lib/cotizacion";
import { CATEGORIAS, bajoStock, formatCantidad } from "@/lib/taller/logic";
import type { ProductoAdmin } from "@/lib/taller/types";
import { actualizarProductoAction, crearProductoAction, registrarEntradaAction, setProductoActivoAction } from "./actions";

type Campos = { nombre: string; categoria: string; unidad: string; stock_minimo: string; precio_costo: string; precio_venta: string; stock_inicial?: string };

const vacio: Campos = { nombre: "", categoria: "insumo", unidad: "unidad", stock_minimo: "0", precio_costo: "", precio_venta: "", stock_inicial: "" };

function desde(p: ProductoAdmin): Campos {
  return {
    nombre: p.nombre,
    categoria: p.categoria,
    unidad: p.unidad,
    stock_minimo: String(p.stock_minimo),
    precio_costo: String(p.precio_costo),
    precio_venta: String(p.precio_venta),
  };
}

function ProductoForm({ inicial, onSubmit, onCancel, nuevo }: { inicial: Campos; nuevo?: boolean; onSubmit: (c: Campos) => Promise<{ ok: boolean; error?: string }>; onCancel?: () => void }) {
  const [c, setC] = useState(inicial);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof Campos, v: string) => setC({ ...c, [k]: v });
  const num = (v: string) => v.replace(/\D/g, "");

  return (
    <form
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await onSubmit(c);
          if (!r.ok) setError(r.error ?? "Error");
          else if (nuevo) setC(vacio);
        });
      }}
    >
      <div className="sm:col-span-2">
        <label className="label">Nombre *</label>
        <input className="input min-h-11" value={c.nombre} onChange={(e) => set("nombre", e.target.value)} placeholder="Aceite 5W30 sintético" />
      </div>
      <div>
        <label className="label">Categoría</label>
        <select className="input min-h-11" value={c.categoria} onChange={(e) => set("categoria", e.target.value)}>
          {CATEGORIAS.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Unidad</label>
        <input className="input min-h-11" list="unidades" value={c.unidad} onChange={(e) => set("unidad", e.target.value)} />
        <datalist id="unidades">
          {["unidad", "L", "juego", "kit", "par", "kg", "m"].map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </div>
      <div>
        <label className="label">Stock mínimo</label>
        <input className="input min-h-11" inputMode="decimal" value={c.stock_minimo} onChange={(e) => set("stock_minimo", e.target.value)} />
      </div>
      <div>
        <label className="label">Precio costo (CLP)</label>
        <input className="input min-h-11" inputMode="numeric" value={c.precio_costo} onChange={(e) => set("precio_costo", num(e.target.value))} />
      </div>
      <div>
        <label className="label">Precio venta (CLP)</label>
        <input className="input min-h-11" inputMode="numeric" value={c.precio_venta} onChange={(e) => set("precio_venta", num(e.target.value))} />
      </div>
      {nuevo && (
        <div>
          <label className="label">Stock inicial</label>
          <input className="input min-h-11" inputMode="decimal" value={c.stock_inicial} onChange={(e) => set("stock_inicial", e.target.value)} />
        </div>
      )}
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
        <button type="submit" className="btn btn-primary min-h-11" disabled={pending}>
          {pending ? "Guardando…" : nuevo ? "Crear producto" : "Guardar"}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost min-h-11" onClick={onCancel}>
            Cancelar
          </button>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </form>
  );
}

export function NuevoProducto() {
  const [abierto, setAbierto] = useState(false);
  if (!abierto)
    return (
      <button type="button" className="btn btn-primary" onClick={() => setAbierto(true)}>
        + Nuevo producto
      </button>
    );
  return (
    <div className="card card-body w-full">
      <h3 className="section-title mb-3">Nuevo producto</h3>
      <ProductoForm inicial={vacio} nuevo onCancel={() => setAbierto(false)} onSubmit={(c) => crearProductoAction(c)} />
    </div>
  );
}

function EntradaForm({ producto, onDone }: { producto: ProductoAdmin; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [e, setE] = useState({ cantidad: "", costo_unitario: String(producto.precio_costo || ""), proveedor: "", nota: "" });
  return (
    <form
      className="grid gap-2 sm:grid-cols-[6rem_8rem_1fr_auto]"
      onSubmit={(ev) => {
        ev.preventDefault();
        setError(null);
        start(async () => {
          const r = await registrarEntradaAction(producto.id, e);
          if (!r.ok) setError(r.error);
          else onDone();
        });
      }}
    >
      <input aria-label="Cantidad" className="input min-h-11" inputMode="decimal" placeholder={`Cant. (${producto.unidad})`} value={e.cantidad} onChange={(x) => setE({ ...e, cantidad: x.target.value })} />
      <input aria-label="Costo unitario" className="input min-h-11" inputMode="numeric" placeholder="Costo unit." value={e.costo_unitario} onChange={(x) => setE({ ...e, costo_unitario: x.target.value.replace(/\D/g, "") })} />
      <input aria-label="Proveedor" className="input min-h-11" placeholder="Proveedor / factura" value={e.proveedor} onChange={(x) => setE({ ...e, proveedor: x.target.value })} />
      <button type="submit" className="btn btn-brand min-h-11" disabled={pending}>
        {pending ? "…" : "Registrar entrada"}
      </button>
      {error && <p className="text-sm text-red-600 sm:col-span-4">{error}</p>}
    </form>
  );
}

export function ProductoFila({ p }: { p: ProductoAdmin }) {
  const [modo, setModo] = useState<"ver" | "editar" | "entrada">("ver");
  const [pending, start] = useTransition();
  const bajo = bajoStock(p);
  return (
    <li className={`card p-4 ${!p.activo ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink-900">
            {p.nombre} {!p.activo && <span className="text-xs text-zinc-500">(inactivo)</span>}
          </p>
          <p className="text-xs text-zinc-500">
            {CATEGORIAS.find((c) => c.value === p.categoria)?.label} · costo {formatCLP(p.precio_costo)} · venta {formatCLP(p.precio_venta)}
          </p>
        </div>
        <div className="text-right">
          <p className={`font-display text-lg font-semibold tabular-nums ${bajo ? "text-m-red" : "text-ink-900"}`}>{formatCantidad(p.stock, p.unidad)}</p>
          <p className="text-[11px] text-zinc-500">mín. {formatCantidad(p.stock_minimo, p.unidad)}</p>
        </div>
        {bajo && p.activo && <span className="badge bg-red-50 text-red-700 ring-red-200">Reponer</span>}
        <div className="flex gap-1.5">
          <button type="button" className="btn btn-secondary btn-sm min-h-9" onClick={() => setModo(modo === "entrada" ? "ver" : "entrada")}>
            + Entrada
          </button>
          <button type="button" className="btn btn-ghost btn-sm min-h-9" onClick={() => setModo(modo === "editar" ? "ver" : "editar")}>
            Editar
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm min-h-9"
            disabled={pending}
            onClick={() => start(async () => {
              const r = await setProductoActivoAction(p.id, !p.activo);
              if (!r.ok) window.alert(r.error);
            })}
          >
            {p.activo ? "Desactivar" : "Activar"}
          </button>
        </div>
      </div>
      {modo === "entrada" && (
        <div className="mt-3 border-t border-zinc-100 pt-3">
          <EntradaForm producto={p} onDone={() => setModo("ver")} />
        </div>
      )}
      {modo === "editar" && (
        <div className="mt-3 border-t border-zinc-100 pt-3">
          <ProductoForm
            inicial={desde(p)}
            onCancel={() => setModo("ver")}
            onSubmit={async (c) => {
              const r = await actualizarProductoAction(p.id, c);
              if (r.ok) setModo("ver");
              return r;
            }}
          />
        </div>
      )}
    </li>
  );
}
