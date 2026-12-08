"use client";

import { useTransition } from "react";
import { ESTADOS_ORDEN, ESTADO_ORDEN_LABEL } from "@/lib/taller/logic";
import type { EstadoOrden } from "@/lib/taller/types";
import { cambiarEstadoOrdenAction } from "../actions";

/** Mover una tarjeta de columna (en tablet es más cómodo que drag & drop). */
export function KanbanEstadoSelect({ ordenId, estado }: { ordenId: string; estado: EstadoOrden }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Mover a"
      value={estado}
      disabled={pending}
      className="w-full cursor-pointer rounded-lg border border-zinc-200 bg-white py-1.5 pl-2 pr-7 text-base text-zinc-700 sm:text-xs"
      onChange={(e) => {
        const nuevo = e.target.value;
        start(async () => {
          const r = await cambiarEstadoOrdenAction(ordenId, nuevo);
          if (!r.ok) window.alert(`Error al guardar: ${r.error}`);
        });
      }}
    >
      {ESTADOS_ORDEN.map((e) => (
        <option key={e} value={e}>
          {ESTADO_ORDEN_LABEL[e]}
        </option>
      ))}
    </select>
  );
}
