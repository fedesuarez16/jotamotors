"use client";

import { useState, useTransition } from "react";
import type { Vehiculo } from "@/lib/taller/types";
import { actualizarVehiculoAction } from "../actions";

export function VehiculoForm({ vehiculo }: { vehiculo: Vehiculo }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [v, setV] = useState({
    marca: vehiculo.marca ?? "",
    modelo: vehiculo.modelo ?? "",
    anio: vehiculo.anio ? String(vehiculo.anio) : "",
    kilometraje: vehiculo.kilometraje != null ? String(vehiculo.kilometraje) : "",
  });

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setMsg(null);
        start(async () => {
          const r = await actualizarVehiculoAction(vehiculo.id, v);
          setMsg(r.ok ? { ok: true, text: "Guardado" } : { ok: false, text: r.error });
        });
      }}
    >
      {(
        [
          ["marca", "Marca"],
          ["modelo", "Modelo"],
          ["anio", "Año"],
          ["kilometraje", "Kilometraje"],
        ] as const
      ).map(([k, l]) => (
        <div key={k}>
          <label className="label" htmlFor={`v-${k}`}>{l}</label>
          <input
            id={`v-${k}`}
            className="input min-h-11"
            inputMode={k === "anio" || k === "kilometraje" ? "numeric" : undefined}
            value={v[k]}
            onChange={(e) => setV({ ...v, [k]: k === "anio" || k === "kilometraje" ? e.target.value.replace(/\D/g, "") : e.target.value })}
          />
        </div>
      ))}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Guardando…" : "Guardar vehículo"}
        </button>
        {msg && <span className={`text-sm ${msg.ok ? "text-emerald-600" : "text-red-600"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
