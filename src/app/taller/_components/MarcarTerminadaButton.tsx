"use client";

import { useState, useTransition } from "react";
import { cambiarEstadoOrdenAction } from "../actions";

/** Marca la orden como terminada desde el panel del mecánico. El server valida que sea el asignado. */
export function MarcarTerminadaButton({ ordenId }: { ordenId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        className="btn btn-primary min-h-12 text-base"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("¿Marcar el trabajo de este vehículo como terminado?")) return;
          setError(null);
          start(async () => {
            const r = await cambiarEstadoOrdenAction(ordenId, "terminada");
            if (!r.ok) setError(r.error ?? "No se pudo marcar como terminada");
          });
        }}
      >
        {pending ? "Guardando…" : "✓ Marcar terminada"}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
