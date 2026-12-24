"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { COMBUSTIBLE_OPCIONES, TESTIGOS, normalizarPatente } from "@/lib/taller/logic";
import type { ClienteResumen, Dano, Servicio, Testigo, TipoIngreso } from "@/lib/taller/types";
import type { VehiculoConCliente } from "@/lib/taller/repo";
import { buscarClientesTallerAction, buscarVehiculoAction, crearIngresoAction } from "../../actions";
import { DamageDiagram } from "../../_components/DamageDiagram";
import { subirFoto } from "../../_components/fotos-client";

function nombreCliente(c: Pick<ClienteResumen, "nombre" | "apellido"> | null | undefined) {
  return [c?.nombre, c?.apellido].filter(Boolean).join(" ") || "Sin nombre";
}

function Seccion({ n, titulo, children, hint }: { n: number; titulo: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <header className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3.5 sm:px-6">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-900 font-display text-sm font-semibold text-white">{n}</span>
        <div className="min-w-0">
          <h3 className="section-title">{titulo}</h3>
          {hint && <p className="text-xs text-zinc-500">{hint}</p>}
        </div>
      </header>
      <div className="flex flex-col gap-4 p-4 sm:p-6">{children}</div>
    </section>
  );
}

function ClienteBuscador({ onSelect }: { onSelect: (c: ClienteResumen) => void }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<ClienteResumen[]>([]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setRes([]);
      return;
    }
    const t = setTimeout(() => buscarClientesTallerAction(term).then(setRes), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="relative">
      <input className="input min-h-11" placeholder="Buscar cliente por nombre, teléfono o RUT…" value={q} onChange={(e) => setQ(e.target.value)} />
      {res.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-lg">
          {res.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="flex w-full flex-col items-start px-3 py-2.5 text-left hover:bg-zinc-50"
                onClick={() => {
                  onSelect(c);
                  setQ("");
                  setRes([]);
                }}
              >
                <span className="text-sm font-medium text-ink-900">{nombreCliente(c)}</span>
                <span className="text-xs text-zinc-500">{[c.telefono, c.email, c.rut].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ServicioSelector({
  servicios,
  value,
  onChange,
}: {
  servicios: Servicio[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const elegidos = new Set(value);
  const term = q.trim().toLowerCase();
  const disponibles = servicios.filter((s) => !elegidos.has(s.id) && (!term || s.nombre.toLowerCase().includes(term)));
  const grupos = new Map<string, Servicio[]>();
  for (const s of disponibles) {
    const cat = s.categoria || "Otros";
    grupos.set(cat, [...(grupos.get(cat) ?? []), s]);
  }
  const porId = new Map(servicios.map((s) => [s.id, s]));

  if (servicios.length === 0) return <p className="text-sm text-zinc-500">No hay servicios activos en el catálogo.</p>;

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <input
          className="input min-h-11"
          placeholder="Tocá para ver los servicios o buscá (ej: aceite, frenos)…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            if (e.key === "Enter") e.preventDefault(); // no enviar el formulario
          }}
        />
        {open && (
          <ul
            onMouseDown={(e) => e.preventDefault()} // evita el blur antes del click
            className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-lg"
          >
            {disponibles.length === 0 && <li className="px-3 py-2.5 text-sm text-zinc-400">Sin coincidencias.</li>}
            {[...grupos].map(([cat, lista]) => (
              <li key={cat}>
                <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{cat}</p>
                <ul>
                  {lista.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className="flex min-h-11 w-full items-center px-3 text-left text-sm text-ink-900 hover:bg-zinc-50"
                        onClick={() => {
                          onChange([...value, s.id]);
                          setQ("");
                        }}
                      >
                        + {s.nombre}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((id) => (
            <li key={id} className="chip chip-active min-h-9 gap-2 pr-1">
              {porId.get(id)?.nombre ?? "Servicio"}
              <button
                type="button"
                aria-label={`Quitar ${porId.get(id)?.nombre ?? "servicio"}`}
                className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-black/10"
                onClick={() => onChange(value.filter((x) => x !== id))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function IngresoForm({ tipoInicial, servicios }: { tipoInicial: TipoIngreso; servicios: Servicio[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [progreso, setProgreso] = useState<string | null>(null);

  const [tipo, setTipo] = useState<TipoIngreso>(tipoInicial);
  const [patente, setPatente] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [vehiculo, setVehiculo] = useState<VehiculoConCliente | null>(null);
  const [buscado, setBuscado] = useState<string | null>(null);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [anio, setAnio] = useState("");

  const [cliente, setCliente] = useState<ClienteResumen | null>(null);
  const [clienteNuevo, setClienteNuevo] = useState(false);
  const [nuevo, setNuevo] = useState({ nombre: "", apellido: "", telefono: "", email: "", rut: "" });

  const [km, setKm] = useState("");
  const [combustible, setCombustible] = useState<number | null>(null);
  const [testigos, setTestigos] = useState<Set<Testigo>>(new Set());
  const [testigoOtro, setTestigoOtro] = useState("");
  const [danos, setDanos] = useState<Dano[]>([]);
  const [problema, setProblema] = useState("");
  const [serviciosElegidos, setServiciosElegidos] = useState<string[]>([]);
  const [observaciones, setObservaciones] = useState("");
  const [fotos, setFotos] = useState<{ file: File; url: string }[]>([]);
  const fotoInput = useRef<HTMLInputElement>(null);

  // Liberar las previews sólo al desmontar (no en cada cambio: siguen visibles).
  const fotosRef = useRef(fotos);
  fotosRef.current = fotos;
  useEffect(() => () => fotosRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  async function buscarPatente() {
    const p = normalizarPatente(patente);
    if (!p || p === buscado) return;
    setBuscando(true);
    const v = await buscarVehiculoAction(p);
    setBuscando(false);
    setBuscado(p);
    setVehiculo(v);
    if (v) {
      setMarca(v.marca ?? "");
      setModelo(v.modelo ?? "");
      setAnio(v.anio ? String(v.anio) : "");
      if (v.cliente) {
        setCliente(v.cliente);
        setClienteNuevo(false);
      }
    }
  }

  function toggleTestigo(t: Testigo) {
    setTestigos((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  }

  function agregarFotos(files: FileList | null) {
    if (!files) return;
    setFotos((prev) => [...prev, ...Array.from(files).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
    if (fotoInput.current) fotoInput.current.value = "";
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const r = await crearIngresoAction({
        patente,
        vehiculo: { marca, modelo, anio },
        cliente_id: clienteNuevo ? null : cliente?.id ?? null,
        cliente_nuevo: clienteNuevo ? nuevo : null,
        tipo,
        kilometraje: km,
        combustible,
        testigos: [...testigos],
        testigo_otro: testigoOtro,
        danos,
        problema,
        observaciones,
        servicios: serviciosElegidos,
      });
      if (!r.ok) {
        setError(r.error);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const fallidas: string[] = [];
      for (const [i, f] of fotos.entries()) {
        setProgreso(`Subiendo foto ${i + 1} de ${fotos.length}…`);
        const up = await subirFoto({ file: f.file, ordenId: r.ordenId, etapa: "recepcion" });
        if (!up.ok) fallidas.push(up.error);
      }
      setProgreso(null);
      if (fallidas.length) window.alert(`La orden se creó, pero ${fallidas.length} foto(s) no se subieron: ${fallidas[0]}`);
      router.push(`/taller/ordenes/${r.ordenId}?nueva=1`);
    });
  }

  const ocupado = pending || progreso !== null;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {error && <div className="alert-error">{error}</div>}

      <div className="grid grid-cols-2 gap-3">
        {(["rapido", "completo"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTipo(t)}
            className={`card flex flex-col items-start gap-1 p-4 text-left transition ${tipo === t ? "ring-2 ring-ink-900" : "opacity-70 hover:opacity-100"}`}
          >
            <span className="font-display text-lg font-semibold text-ink-900">{t === "rapido" ? "Ingreso rápido" : "Ingreso completo"}</span>
            <span className="text-xs text-zinc-500">
              {t === "rapido" ? "Mantención o revisión rápida" : "Diagnóstico o reparación mayor, con daños"}
            </span>
          </button>
        ))}
      </div>

      <Seccion n={1} titulo="Vehículo" hint="Si la patente ya existe se completan los datos">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label className="label" htmlFor="patente">Patente *</label>
            <input
              id="patente"
              className="input min-h-12 font-mono text-lg uppercase tracking-widest"
              placeholder="ABCD12"
              value={patente}
              onChange={(e) => {
                setPatente(e.target.value.toUpperCase());
                setBuscado(null);
                setVehiculo(null);
              }}
              onBlur={buscarPatente}
              required
              autoComplete="off"
            />
          </div>
          <button type="button" className="btn btn-secondary min-h-12 self-end" onClick={buscarPatente} disabled={buscando}>
            {buscando ? "Buscando…" : "Buscar"}
          </button>
        </div>
        {buscado && (
          <p className={`text-sm ${vehiculo ? "text-emerald-700" : "text-zinc-500"}`}>
            {vehiculo ? `Vehículo conocido · última lectura ${vehiculo.kilometraje?.toLocaleString("es-CL") ?? "—"} km` : "Patente nueva: se registra el vehículo."}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="marca">Marca</label>
            <input id="marca" className="input min-h-11" value={marca} onChange={(e) => setMarca(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="modelo">Modelo</label>
            <input id="modelo" className="input min-h-11" value={modelo} onChange={(e) => setModelo(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="anio">Año</label>
            <input id="anio" className="input min-h-11" inputMode="numeric" value={anio} onChange={(e) => setAnio(e.target.value.replace(/\D/g, ""))} maxLength={4} />
          </div>
        </div>
      </Seccion>

      <Seccion n={2} titulo="Cliente">
        {cliente && !clienteNuevo ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5">
            <div className="min-w-0">
              <p className="font-medium text-ink-900">{nombreCliente(cliente)}</p>
              <p className="truncate text-xs text-zinc-500">{[cliente.telefono, cliente.email, cliente.rut].filter(Boolean).join(" · ")}</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCliente(null)}>
              Cambiar
            </button>
          </div>
        ) : clienteNuevo ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["nombre", "Nombre *"],
                ["apellido", "Apellido"],
                ["telefono", "Teléfono"],
                ["email", "Email"],
                ["rut", "RUT"],
              ] as const
            ).map(([k, l]) => (
              <div key={k}>
                <label className="label" htmlFor={`cli-${k}`}>{l}</label>
                <input
                  id={`cli-${k}`}
                  className="input min-h-11"
                  type={k === "email" ? "email" : k === "telefono" ? "tel" : "text"}
                  value={nuevo[k]}
                  onChange={(e) => setNuevo({ ...nuevo, [k]: e.target.value })}
                />
              </div>
            ))}
            <button type="button" className="btn btn-ghost self-end" onClick={() => setClienteNuevo(false)}>
              Buscar cliente existente
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <ClienteBuscador onSelect={setCliente} />
            <button type="button" className="btn btn-secondary self-start" onClick={() => setClienteNuevo(true)}>
              + Cliente nuevo
            </button>
          </div>
        )}
      </Seccion>

      <Seccion n={3} titulo="Recepción" hint="Kilometraje, combustible y testigos del tablero">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="km">Kilometraje</label>
            <input id="km" className="input min-h-11" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value.replace(/\D/g, ""))} placeholder="Ej: 58200" />
          </div>
          <div>
            <span className="label">Combustible</span>
            <div className="grid grid-cols-5 gap-1.5">
              {COMBUSTIBLE_OPCIONES.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setCombustible(o.value)}
                  className={`chip min-h-11 justify-center px-1 ${combustible === o.value ? "chip-active" : ""}`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <span className="label">Testigos encendidos</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TESTIGOS.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={testigos.has(t.value)}
                onClick={() => toggleTestigo(t.value)}
                className={`chip min-h-11 justify-center text-sm ${testigos.has(t.value) ? "border-amber-500 bg-amber-50 text-amber-800" : ""}`}
              >
                {testigos.has(t.value) ? "● " : ""}
                {t.label}
              </button>
            ))}
          </div>
          {testigos.has("otro") && (
            <input className="input mt-2 min-h-11" placeholder="¿Qué testigo?" value={testigoOtro} onChange={(e) => setTestigoOtro(e.target.value)} />
          )}
        </div>
        <div>
          <span className="label">Servicios a realizar</span>
          <ServicioSelector servicios={servicios} value={serviciosElegidos} onChange={setServiciosElegidos} />
        </div>
        <div>
          <label className="label" htmlFor="problema">{tipo === "rapido" ? "Motivo (mantención / revisión)" : "Problema reportado por el cliente"}</label>
          <textarea id="problema" className="input min-h-20" value={problema} onChange={(e) => setProblema(e.target.value)} />
        </div>
      </Seccion>

      {tipo === "completo" && (
        <Seccion n={4} titulo="Daños de carrocería">
          <DamageDiagram value={danos} onChange={setDanos} />
          <div>
            <label className="label" htmlFor="obs">Observaciones de recepción</label>
            <textarea id="obs" className="input min-h-20" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
          </div>
        </Seccion>
      )}

      <Seccion n={tipo === "completo" ? 5 : 4} titulo="Fotos de recepción" hint="Se comprimen antes de subir">
        <input ref={fotoInput} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => agregarFotos(e.target.files)} />
        <button type="button" className="btn btn-secondary min-h-12 self-start text-base" onClick={() => fotoInput.current?.click()}>
          📷 Tomar / agregar fotos
        </button>
        {fotos.length > 0 && (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {fotos.map((f, i) => (
              <li key={f.url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt={`Foto ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
                <button
                  type="button"
                  className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"
                  onClick={() => {
                    URL.revokeObjectURL(f.url);
                    setFotos(fotos.filter((_, j) => j !== i));
                  }}
                  aria-label="Quitar foto"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </Seccion>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <button type="submit" className="btn btn-primary min-h-12 w-full text-base" disabled={ocupado}>
          {progreso ?? (pending ? "Guardando…" : "Guardar ficha y crear orden")}
        </button>
      </div>
    </form>
  );
}
