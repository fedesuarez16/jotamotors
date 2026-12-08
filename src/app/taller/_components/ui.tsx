// Piezas visuales compartidas del módulo Taller (sirven en server y client components).
import { ESTADO_ORDEN_LABEL, ESTADO_TAREA_LABEL } from "@/lib/taller/logic";
import type { EstadoOrden, EstadoTarea } from "@/lib/taller/types";

const ESTADO_ORDEN_CLS: Record<EstadoOrden, string> = {
  ingresada: "bg-zinc-100 text-zinc-700 ring-zinc-200",
  diagnostico: "bg-amber-50 text-amber-800 ring-amber-200",
  reparacion: "bg-brand-50 text-brand-700 ring-brand-200",
  terminada: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  entregada: "bg-ink-900 text-white ring-ink-900",
};

const ESTADO_TAREA_CLS: Record<EstadoTarea, string> = {
  pendiente: "bg-zinc-100 text-zinc-700 ring-zinc-200",
  en_curso: "bg-brand-50 text-brand-700 ring-brand-200",
  realizada: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

export function EstadoOrdenBadge({ estado }: { estado: EstadoOrden }) {
  return (
    <span className={`badge ${ESTADO_ORDEN_CLS[estado]}`}>
      <span className="badge-dot" />
      {ESTADO_ORDEN_LABEL[estado]}
    </span>
  );
}

export function EstadoTareaBadge({ estado }: { estado: EstadoTarea }) {
  return <span className={`badge ${ESTADO_TAREA_CLS[estado]}`}>{ESTADO_TAREA_LABEL[estado]}</span>;
}

export function Patente({ value, size = "md" }: { value: string; size?: "md" | "lg" }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border-2 border-ink-900 bg-white font-mono font-bold tracking-widest text-ink-900 ${
        size === "lg" ? "px-3 py-1 text-xl" : "px-2 py-0.5 text-sm"
      }`}
    >
      {value}
    </span>
  );
}

export function Progreso({ realizadas, total, pct }: { realizadas: number; total: number; pct: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs tabular-nums text-zinc-500">
        {realizadas}/{total}
      </span>
    </div>
  );
}

export function ErrorBox({ titulo, mensaje }: { titulo: string; mensaje: string }) {
  return (
    <div className="alert-error">
      <p className="text-sm font-medium text-red-800">{titulo}</p>
      <p className="mt-1 font-mono text-xs text-red-600">{mensaje}</p>
    </div>
  );
}

export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "America/Santiago" });
}

export function fechaHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-CL", { dateStyle: "short", timeStyle: "short", timeZone: "America/Santiago" });
}
