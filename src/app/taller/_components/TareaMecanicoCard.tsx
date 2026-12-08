"use client";

import { useEffect, useState, useTransition } from "react";
import { checkDesdeEstadoTarea, estadoTareaDesdeCheck } from "@/lib/taller/logic";
import { setEstadoTareaAction, setNotaTareaAction } from "../actions";
import { FotoUploader } from "./FotoUploader";
import { EstadoTareaBadge } from "./ui";
import type { EstadoTarea, Tarea } from "@/lib/taller/types";

/** Tarjeta táctil de una tarea: checkbox grande para marcarla como realizada, pensado para tablet. */
export function TareaMecanicoCard({ tarea, mostrarMecanico = false }: { tarea: Tarea; mostrarMecanico?: boolean }) {
  const [pending, start] = useTransition();
  const [editandoNota, setEditandoNota] = useState(false);
  const [nota, setNota] = useState(tarea.nota ?? "");
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Error");
    });
  }

  // Optimista: el check cambia al instante y vuelve atrás si el server rechaza.
  const [realizada, setRealizada] = useState(checkDesdeEstadoTarea(tarea.estado));
  useEffect(() => setRealizada(checkDesdeEstadoTarea(tarea.estado)), [tarea.estado]);

  const estadoMostrado: EstadoTarea = realizada ? "realizada" : tarea.estado === "realizada" ? "pendiente" : tarea.estado;

  function toggle(checked: boolean) {
    const anterior = realizada;
    setRealizada(checked);
    setError(null);
    start(async () => {
      const r = await setEstadoTareaAction(tarea.id, estadoTareaDesdeCheck(checked));
      if (!r.ok) {
        setRealizada(anterior);
        setError(r.error ?? "Error");
      }
    });
  }

  return (
    <div className={`rounded-xl border p-4 ${realizada ? "border-emerald-200 bg-emerald-50/50" : "border-zinc-200 bg-white"}`}>
      <div className="mb-3 flex items-start gap-3">
        <label className="-m-1 flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-lg">
          <input
            type="checkbox"
            className="h-8 w-8 cursor-pointer accent-emerald-600"
            checked={realizada}
            disabled={pending}
            onChange={(e) => toggle(e.target.checked)}
            aria-label={`Marcar como realizada: ${tarea.descripcion}`}
          />
        </label>
        <div className="min-w-0 flex-1 pt-1.5">
          <p className={`text-base font-semibold ${realizada ? "text-zinc-500 line-through" : "text-ink-900"}`}>{tarea.descripcion}</p>
          {mostrarMecanico && <p className="text-xs text-zinc-500">{tarea.mecanico_nombre ?? "Sin asignar"}</p>}
          {tarea.nota && !editandoNota && <p className="mt-1 whitespace-pre-line text-sm text-zinc-600">📝 {tarea.nota}</p>}
        </div>
        <EstadoTareaBadge estado={estadoMostrado} />
      </div>

      {editandoNota && (
        <div className="mb-3 flex flex-col gap-2">
          <textarea className="input min-h-20 text-base" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota sobre el trabajo" autoFocus />
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-primary min-h-12 flex-1"
              disabled={pending}
              onClick={() =>
                run(async () => {
                  const r = await setNotaTareaAction(tarea.id, nota);
                  if (r.ok) setEditandoNota(false);
                  return r;
                })
              }
            >
              Guardar nota
            </button>
            <button type="button" className="btn btn-ghost min-h-12" onClick={() => setEditandoNota(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <FotoUploader ordenId={tarea.orden_id} tareaId={tarea.id} etapa="trabajo" label="Foto" big />
        {!editandoNota && (
          <button type="button" className="btn btn-secondary min-h-14 text-base" onClick={() => setEditandoNota(true)}>
            ✎ Nota
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
