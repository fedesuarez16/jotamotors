"use client";

import { useState } from "react";
import { buscarOpciones, existeNombre } from "@/lib/servicios";
import type { Servicio } from "@/lib/taller/types";
import { crearServicioRapidoAction } from "../actions";

export type Opcion = { id: string; nombre: string; categoria?: string | null; detalle?: string; disabled?: boolean };

/**
 * Lista desplegable con búsqueda. Con `onCrear`, si lo escrito no existe ofrece crearlo ahí mismo.
 * `valor` es para selección única: muestra el nombre elegido cuando la lista está cerrada.
 */
export function Buscador({
  opciones,
  ocultas = [],
  valor = "",
  onElegir,
  onCrear,
  placeholder,
  id,
  ariaLabel,
}: {
  opciones: Opcion[];
  ocultas?: string[];
  valor?: string;
  onElegir: (id: string) => void;
  onCrear?: (nombre: string) => Promise<{ ok: true; id: string } | { ok: false; error: string }>;
  placeholder: string;
  id?: string;
  ariaLabel?: string;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const elegido = opciones.find((o) => o.id === valor);
  const nombre = q.trim().replace(/\s+/g, " ");
  const disponibles = buscarOpciones(
    opciones.filter((o) => !ocultas.includes(o.id)),
    q
  );
  const yaExiste = existeNombre(opciones, nombre);
  const grupos = new Map<string, Opcion[]>();
  for (const o of disponibles) {
    const cat = o.categoria === undefined ? "" : o.categoria || "Otros";
    grupos.set(cat, [...(grupos.get(cat) ?? []), o]);
  }

  function elegir(opcionId: string) {
    onElegir(opcionId);
    setQ("");
    setOpen(false);
  }

  async function crear() {
    if (!onCrear || creando) return;
    setCreando(true);
    setError(null);
    try {
      const r = await onCrear(nombre);
      if (r.ok) elegir(r.id);
      else setError(r.error);
    } catch {
      setError("No se pudo crear. Revisá la conexión y probá de nuevo.");
    } finally {
      setCreando(false);
    }
  }

  return (
    <div className="relative min-w-0">
      <input
        id={id}
        aria-label={ariaLabel}
        className="input min-h-11 text-base"
        autoComplete="off"
        placeholder={elegido?.nombre ?? placeholder}
        value={open ? q : q || (elegido?.nombre ?? "")}
        disabled={creando}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setError(null);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key === "Enter") {
            e.preventDefault(); // no enviar el formulario
            const primera = disponibles.find((o) => !o.disabled);
            if (nombre && primera) elegir(primera.id);
          }
        }}
      />
      {open && (
        <ul
          onMouseDown={(e) => e.preventDefault()} // evita el blur antes del click
          className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white pt-1 shadow-lg"
        >
          {disponibles.length === 0 && (
            <li className="px-3 py-2.5 text-sm text-zinc-500">
              {yaExiste ? "Ya está agregado." : nombre ? "Sin coincidencias." : "No hay opciones disponibles."}
            </li>
          )}
          {[...grupos].map(([cat, lista]) => (
            <li key={cat}>
              {cat && <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{cat}</p>}
              <ul>
                {lista.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-sm text-ink-900 hover:bg-zinc-50 disabled:opacity-40"
                      disabled={o.disabled}
                      onClick={() => elegir(o.id)}
                    >
                      <span>{o.nombre}</span>
                      {o.detalle && <span className="shrink-0 text-xs text-zinc-500">{o.detalle}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
          {onCrear && nombre && !yaExiste && (
            <li className="sticky bottom-0 border-t border-zinc-100 bg-white">
              <button
                type="button"
                className="flex min-h-11 w-full items-center px-3 text-left text-sm font-semibold text-ink-900 hover:bg-zinc-50"
                disabled={creando}
                onClick={crear}
              >
                {creando ? "Creando…" : `+ Crear servicio “${nombre}”`}
              </button>
            </li>
          )}
        </ul>
      )}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}

/** Catálogo del server más los servicios recién creados, disponibles sin esperar el refresh. */
export function useCatalogoServicios(servicios: Servicio[]) {
  const [nuevos, setNuevos] = useState<Servicio[]>([]);
  const ids = new Set(servicios.map((s) => s.id));
  const catalogo = [...servicios, ...nuevos.filter((n) => !ids.has(n.id))];

  async function crear(nombre: string) {
    const r = await crearServicioRapidoAction(nombre);
    if (!r.ok) return r;
    setNuevos((prev) => [...prev.filter((n) => n.id !== r.servicio.id), r.servicio]);
    return { ok: true as const, id: r.servicio.id };
  }
  return { catalogo, crear };
}
