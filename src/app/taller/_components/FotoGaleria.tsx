"use client";

import { useState, useTransition } from "react";
import { eliminarFotoAction } from "../actions";
import type { Foto } from "@/lib/taller/types";

function fecha(iso: string) {
  return new Date(iso).toLocaleString("es-CL", { dateStyle: "short", timeStyle: "short", timeZone: "America/Santiago" });
}

export function FotoGaleria({ fotos, puedeBorrar }: { fotos: Foto[]; puedeBorrar: boolean }) {
  const [abierta, setAbierta] = useState<Foto | null>(null);
  const [pending, start] = useTransition();

  if (fotos.length === 0) return <p className="text-sm text-zinc-400">Sin fotos.</p>;

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {fotos.map((f) => (
          <li key={f.id} className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
            <button type="button" className="block w-full" onClick={() => setAbierta(f)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada privada, no pasa por next/image */}
              <img src={`/taller/fotos/${f.id}`} alt={f.comentario ?? "Foto"} loading="lazy" className="aspect-[4/3] w-full object-cover" />
            </button>
            <div className="p-2">
              {f.comentario && <p className="line-clamp-2 text-xs text-zinc-700">{f.comentario}</p>}
              <p className="text-[11px] text-zinc-400">
                {fecha(f.created_at)}
                {f.created_by_nombre ? ` · ${f.created_by_nombre}` : ""}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {abierta && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4" onClick={() => setAbierta(null)}>
          <div className="flex justify-end gap-2">
            {puedeBorrar && (
              <button
                type="button"
                className="btn btn-danger"
                disabled={pending}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!window.confirm("¿Borrar esta foto?")) return;
                  start(async () => {
                    const r = await eliminarFotoAction(abierta.id);
                    if (!r.ok) window.alert(r.error);
                    setAbierta(null);
                  });
                }}
              >
                Borrar
              </button>
            )}
            <button type="button" className="btn btn-secondary">
              Cerrar
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/taller/fotos/${abierta.id}`} alt={abierta.comentario ?? "Foto"} className="max-h-full max-w-full object-contain" />
          </div>
          {abierta.comentario && <p className="mt-2 text-center text-sm text-white">{abierta.comentario}</p>}
        </div>
      )}
    </>
  );
}
