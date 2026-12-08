"use client";

import { useState } from "react";
import { TIPOS_DANO, VISTAS_DANO } from "@/lib/taller/logic";
import type { Dano, TipoDano, VistaDano } from "@/lib/taller/types";

const COLOR: Record<TipoDano, string> = {
  rayon: "#d97706",
  golpe: "#e0303e",
  cristal: "#1fb3e6",
  otro: "#52525b",
};

const VIEWBOX: Record<VistaDano, { w: number; h: number }> = {
  superior: { w: 120, h: 240 },
  izquierda: { w: 260, h: 120 },
  derecha: { w: 260, h: 120 },
};

const STROKE = { fill: "#fafafa", stroke: "#3f3f46", strokeWidth: 1.5, strokeLinejoin: "round" as const };
const GLASS = { fill: "#e4e4e7", stroke: "#3f3f46", strokeWidth: 1.2 };

function AutoSuperior() {
  return (
    <g>
      {[40, 170].map((y) => (
        <g key={y}>
          <rect x="9" y={y} width="10" height="32" rx="3" fill="#27272a" />
          <rect x="101" y={y} width="10" height="32" rx="3" fill="#27272a" />
        </g>
      ))}
      <rect x="18" y="8" width="84" height="224" rx="34" {...STROKE} />
      <ellipse cx="14" cy="96" rx="6" ry="4" {...STROKE} />
      <ellipse cx="106" cy="96" rx="6" ry="4" {...STROKE} />
      <path d="M30 80 L90 80 L84 102 L36 102 Z" {...GLASS} />
      <rect x="35" y="106" width="50" height="68" rx="6" {...STROKE} />
      <path d="M36 178 L84 178 L90 198 L30 198 Z" {...GLASS} />
      <line x1="60" y1="14" x2="60" y2="74" stroke="#d4d4d8" strokeWidth="1" />
      <text x="60" y="28" textAnchor="middle" fontSize="8" fill="#a1a1aa" fontFamily="sans-serif">FRENTE</text>
    </g>
  );
}

function AutoLateral() {
  return (
    <g>
      <path
        d="M18 80 L18 64 Q20 54 38 51 L72 46 L100 22 Q106 17 116 17 L170 17 Q181 17 189 25 L212 48 L236 52 Q247 55 247 66 L247 80 Q247 87 239 87 L24 87 Q16 87 18 80 Z"
        {...STROKE}
      />
      <path d="M106 25 L141 25 L141 46 L82 46 Z" {...GLASS} />
      <path d="M147 25 L174 25 Q181 25 185 31 L200 46 L147 46 Z" {...GLASS} />
      <line x1="144" y1="21" x2="144" y2="85" stroke="#3f3f46" strokeWidth="1" />
      <line x1="84" y1="48" x2="84" y2="85" stroke="#3f3f46" strokeWidth="1" />
      <rect x="20" y="58" width="12" height="6" rx="2" fill="#fde68a" stroke="#3f3f46" strokeWidth="0.8" />
      <rect x="238" y="60" width="8" height="8" rx="2" fill="#fca5a5" stroke="#3f3f46" strokeWidth="0.8" />
      {[62, 202].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="87" r="17" fill="#27272a" />
          <circle cx={cx} cy="87" r="7" fill="#a1a1aa" />
        </g>
      ))}
    </g>
  );
}

function Vista({
  vista,
  danos,
  pendiente,
  onPick,
}: {
  vista: VistaDano;
  danos: { d: Dano; n: number }[];
  pendiente: { x: number; y: number } | null;
  onPick?: (x: number, y: number) => void;
}) {
  const { w, h } = VIEWBOX[vista];
  const label = VISTAS_DANO.find((v) => v.value === vista)?.label;

  function handleClick(e: React.MouseEvent<SVGSVGElement>) {
    if (!onPick) return;
    const r = e.currentTarget.getBoundingClientRect();
    onPick(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
  }

  return (
    <figure className="flex flex-col items-center gap-1">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className={`w-full touch-manipulation select-none ${onPick ? "cursor-crosshair" : ""} ${vista === "superior" ? "max-w-[180px]" : ""}`}
        onClick={handleClick}
        role={onPick ? "button" : "img"}
        aria-label={`Vista ${label}`}
      >
        {vista === "superior" ? (
          <AutoSuperior />
        ) : vista === "derecha" ? (
          <g transform={`translate(${w},0) scale(-1,1)`}>
            <AutoLateral />
          </g>
        ) : (
          <AutoLateral />
        )}
        {danos.map(({ d, n }) => (
          <g key={n} transform={`translate(${(d.x / 100) * w},${(d.y / 100) * h})`}>
            <circle r="7" fill={COLOR[d.tipo]} stroke="#fff" strokeWidth="1.5" />
            <text textAnchor="middle" dy="3" fontSize="8" fontWeight="700" fill="#fff" fontFamily="sans-serif">
              {n}
            </text>
          </g>
        ))}
        {pendiente && (
          <circle cx={(pendiente.x / 100) * w} cy={(pendiente.y / 100) * h} r="7" fill="none" stroke="#1d4fd7" strokeWidth="2" strokeDasharray="3 2" />
        )}
      </svg>
      <figcaption className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">{label}</figcaption>
    </figure>
  );
}

export function DamageDiagram({ value, onChange }: { value: Dano[]; onChange?: (danos: Dano[]) => void }) {
  const editable = Boolean(onChange);
  const [pendiente, setPendiente] = useState<{ vista: VistaDano; x: number; y: number } | null>(null);
  const [tipo, setTipo] = useState<TipoDano>("rayon");
  const [nota, setNota] = useState("");

  const numerados = value.map((d, i) => ({ d, n: i + 1 }));
  const de = (v: VistaDano) => numerados.filter(({ d }) => d.vista === v);
  const pick = (vista: VistaDano) => (editable ? (x: number, y: number) => setPendiente({ vista, x, y }) : undefined);
  const pendienteEn = (v: VistaDano) => (pendiente?.vista === v ? pendiente : null);

  function agregar() {
    if (!pendiente || !onChange) return;
    onChange([...value, { vista: pendiente.vista, x: Math.round(pendiente.x * 10) / 10, y: Math.round(pendiente.y * 10) / 10, tipo, nota: nota.trim() }]);
    setPendiente(null);
    setNota("");
  }

  return (
    <div className="flex flex-col gap-4">
      {editable && <p className="text-sm text-zinc-500">Tocá el dibujo en el punto exacto del daño.</p>}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3">
        <Vista vista="superior" danos={de("superior")} pendiente={pendienteEn("superior")} onPick={pick("superior")} />
        <div className="flex flex-col gap-3">
          <Vista vista="izquierda" danos={de("izquierda")} pendiente={pendienteEn("izquierda")} onPick={pick("izquierda")} />
          <Vista vista="derecha" danos={de("derecha")} pendiente={pendienteEn("derecha")} onPick={pick("derecha")} />
        </div>
      </div>

      {pendiente && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 p-3">
          <p className="mb-2 text-sm font-medium text-brand-700">Nuevo daño en vista {VISTAS_DANO.find((v) => v.value === pendiente.vista)?.label.toLowerCase()}</p>
          <div className="mb-2 flex flex-wrap gap-2">
            {TIPOS_DANO.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTipo(t.value)}
                className={`chip min-h-11 px-4 text-sm ${tipo === t.value ? "chip-active" : ""}`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLOR[t.value] }} />
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input" placeholder="Nota (ej: rayón puerta trasera)" value={nota} onChange={(e) => setNota(e.target.value)} />
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary min-h-11 flex-1" onClick={agregar}>
                Agregar
              </button>
              <button type="button" className="btn btn-ghost min-h-11" onClick={() => setPendiente(null)}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {value.length > 0 && (
        <ol className="flex flex-col gap-1.5">
          {numerados.map(({ d, n }) => (
            <li key={n} className="flex items-center gap-2 rounded-lg border border-zinc-100 bg-white px-3 py-2 text-sm">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: COLOR[d.tipo] }}>
                {n}
              </span>
              <span className="font-medium text-ink-900">{TIPOS_DANO.find((t) => t.value === d.tipo)?.label}</span>
              <span className="text-xs text-zinc-400">{VISTAS_DANO.find((v) => v.value === d.vista)?.label}</span>
              <span className="min-w-0 flex-1 truncate text-zinc-600">{d.nota}</span>
              {editable && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-red-600"
                  onClick={() => onChange?.(value.filter((_, i) => i !== n - 1))}
                  aria-label={`Quitar daño ${n}`}
                >
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
      {!editable && value.length === 0 && <p className="text-sm text-zinc-400">Sin daños registrados.</p>}
    </div>
  );
}
