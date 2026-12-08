"use client";

import { useState, useTransition } from "react";
import { formatCLP } from "@/lib/cotizacion";
import type { ServicioAdmin } from "@/lib/taller/types";
import { actualizarServicioAction, crearServicioAction, setServicioActivoAction } from "./actions";

type Campos = { nombre: string; categoria: string; precio: string };

const vacio: Campos = { nombre: "", categoria: "", precio: "" };

function ServicioForm({
  inicial,
  nuevo,
  categorias,
  onSubmit,
  onCancel,
}: {
  inicial: Campos;
  nuevo?: boolean;
  categorias: string[];
  onSubmit: (c: Campos) => Promise<{ ok: boolean; error?: string }>;
  onCancel?: () => void;
}) {
  const [c, setC] = useState(inicial);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof Campos, v: string) => setC({ ...c, [k]: v });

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
        <input className="input min-h-11" value={c.nombre} onChange={(e) => set("nombre", e.target.value)} placeholder="Cambio de aceite y filtro" />
      </div>
      <div>
        <label className="label">Categoría</label>
        <input className="input min-h-11" list="categorias-servicio" value={c.categoria} onChange={(e) => set("categoria", e.target.value)} />
        <datalist id="categorias-servicio">
          {categorias.map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
      </div>
      <div>
        <label className="label">Precio (CLP neto) *</label>
        <input
          className="input min-h-11"
          inputMode="numeric"
          value={c.precio ? Number(c.precio).toLocaleString("es-CL") : ""}
          onChange={(e) => set("precio", e.target.value.replace(/\D/g, ""))}
          placeholder="0"
        />
      </div>
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
        <button type="submit" className="btn btn-primary min-h-11" disabled={pending}>
          {pending ? "Guardando…" : nuevo ? "Crear servicio" : "Guardar"}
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

export function NuevoServicio({ categorias }: { categorias: string[] }) {
  const [abierto, setAbierto] = useState(false);
  if (!abierto)
    return (
      <button type="button" className="btn btn-primary" onClick={() => setAbierto(true)}>
        + Nuevo servicio
      </button>
    );
  return (
    <div className="card card-body w-full">
      <h3 className="section-title mb-3">Nuevo servicio</h3>
      <ServicioForm inicial={vacio} nuevo categorias={categorias} onCancel={() => setAbierto(false)} onSubmit={(c) => crearServicioAction(c)} />
    </div>
  );
}

export function ServicioFila({ s, categorias }: { s: ServicioAdmin; categorias: string[] }) {
  const [editando, setEditando] = useState(false);
  const [pending, start] = useTransition();
  return (
    <li className={`card p-4 ${!s.activo ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink-900">
            {s.nombre} {!s.activo && <span className="text-xs text-zinc-500">(inactivo)</span>}
          </p>
          <p className="text-xs text-zinc-500">{s.categoria ?? "Sin categoría"}</p>
        </div>
        <p className="font-display text-lg font-semibold tabular-nums text-ink-900">{formatCLP(s.precio)}</p>
        <div className="flex gap-1.5">
          <button type="button" className="btn btn-ghost btn-sm min-h-9" onClick={() => setEditando(!editando)}>
            Editar
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm min-h-9"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await setServicioActivoAction(s.id, !s.activo);
                if (!r.ok) window.alert(r.error);
              })
            }
          >
            {s.activo ? "Desactivar" : "Activar"}
          </button>
        </div>
      </div>
      {editando && (
        <div className="mt-3 border-t border-zinc-100 pt-3">
          <ServicioForm
            inicial={{ nombre: s.nombre, categoria: s.categoria ?? "", precio: String(s.precio) }}
            categorias={categorias}
            onCancel={() => setEditando(false)}
            onSubmit={async (c) => {
              const r = await actualizarServicioAction(s.id, c);
              if (r.ok) setEditando(false);
              return r;
            }}
          />
          <p className="mt-2 text-xs text-zinc-500">Cambiar el precio no modifica las órdenes ya cargadas: conservan el precio de cuando se agregó el servicio.</p>
        </div>
      )}
    </li>
  );
}
