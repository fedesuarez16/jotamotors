"use client";

import { useState, useTransition } from "react";
import { formatCLP } from "@/lib/cotizacion";
import { ESTADOS_ORDEN, ESTADO_ORDEN_LABEL, ESTADOS_TAREA, ESTADO_TAREA_LABEL, formatCantidad, subtotalItem } from "@/lib/taller/logic";
import type { EstadoOrden, ItemAdmin, ProductoAdmin, ServicioAdmin, ServicioOrdenAdmin, Tarea, TotalesOrden } from "@/lib/taller/types";
import {
  actualizarOrdenAction,
  actualizarServicioOrdenAction,
  agregarItemAction,
  agregarServicioOrdenAction,
  asignarMecanicoOrdenAction,
  asignarTareaAction,
  cambiarEstadoOrdenAction,
  crearTareaAction,
  eliminarTareaAction,
  quitarItemAction,
  quitarServicioOrdenAction,
  setEstadoTareaAction,
} from "../actions";

type R = { ok: boolean; error?: string };

function useAccion() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<R>, onOk?: () => void) => {
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Error");
      else onOk?.();
    });
  };
  return { pending, error, run };
}

/* ---------- Estado de la orden ---------- */

/** `opciones`: estados a los que la sesión puede llevar la orden (el server lo vuelve a validar). */
export function EstadoOrdenSelect({ ordenId, estado, opciones = ESTADOS_ORDEN }: { ordenId: string; estado: EstadoOrden; opciones?: EstadoOrden[] }) {
  const { pending, error, run } = useAccion();
  return (
    <div className="flex flex-col gap-1">
      <select
        aria-label="Estado de la orden"
        className="input min-h-11 font-medium"
        value={estado}
        disabled={pending}
        onChange={(e) => {
          const nuevo = e.target.value;
          if (nuevo === "entregada" && !window.confirm("¿Marcar como entregada y cerrar la orden?")) return;
          run(() => cambiarEstadoOrdenAction(ordenId, nuevo));
        }}
      >
        {(opciones.includes(estado) ? opciones : [estado, ...opciones]).map((e) => (
          <option key={e} value={e}>
            {ESTADO_ORDEN_LABEL[e]}
          </option>
        ))}
      </select>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

/* ---------- Mecánico asignado ---------- */

export function MecanicoAsignadoSelect({
  ordenId,
  mecanicoId,
  mecanicoNombre,
  mecanicos,
}: {
  ordenId: string;
  mecanicoId: string | null;
  mecanicoNombre: string | null;
  mecanicos: { id: string; nombre: string }[];
}) {
  const { pending, error, run } = useAccion();
  const dadoDeBaja = mecanicoId !== null && !mecanicos.some((m) => m.id === mecanicoId);
  return (
    <div className="flex flex-col gap-2">
      <select
        aria-label="Mecánico asignado"
        className="input min-h-12 text-base"
        value={mecanicoId ?? ""}
        disabled={pending}
        onChange={(e) => run(() => asignarMecanicoOrdenAction(ordenId, e.target.value || null))}
      >
        <option value="">Sin asignar</option>
        {mecanicos.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nombre}
          </option>
        ))}
        {dadoDeBaja && <option value={mecanicoId}>{mecanicoNombre ?? "Mecánico dado de baja"}</option>}
      </select>
      <p className="text-xs text-zinc-500">
        {pending ? "Guardando…" : mecanicoId ? "El mecánico ve esta orden en su panel y puede cargar servicios y repuestos." : "Elegí quién trabaja en este vehículo."}
      </p>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

/* ---------- Problema, diagnóstico y mano de obra ---------- */

export function DatosOrdenForm({
  ordenId,
  problema,
  diagnostico,
  manoObra,
}: {
  ordenId: string;
  problema: string | null;
  diagnostico: string | null;
  manoObra: number;
}) {
  const { pending, error, run } = useAccion();
  const [p, setP] = useState(problema ?? "");
  const [d, setD] = useState(diagnostico ?? "");
  const [m, setM] = useState(manoObra ? String(manoObra) : "");
  const [ok, setOk] = useState(false);
  const dirty = p !== (problema ?? "") || d !== (diagnostico ?? "") || Number(m || 0) !== manoObra;

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setOk(false);
        run(() => actualizarOrdenAction(ordenId, { problema: p, diagnostico: d, mano_obra: m }), () => setOk(true));
      }}
    >
      <div>
        <label className="label" htmlFor="problema">Problema / motivo</label>
        <textarea id="problema" className="input min-h-16" value={p} onChange={(e) => setP(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="diagnostico">Diagnóstico</label>
        <textarea id="diagnostico" className="input min-h-20" value={d} onChange={(e) => setD(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="mano">Mano de obra (CLP neto)</label>
        <input
          id="mano"
          className="input min-h-11"
          inputMode="numeric"
          value={m ? Number(m).toLocaleString("es-CL") : ""}
          onChange={(e) => setM(e.target.value.replace(/\D/g, ""))}
          placeholder="0"
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {ok && !dirty && <p className="text-sm text-emerald-600">Guardado</p>}
      <button type="submit" className="btn btn-primary min-h-11" disabled={pending || !dirty}>
        {pending ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}

/* ---------- Tareas ---------- */

export function TareasAdmin({ ordenId, tareas, mecanicos }: { ordenId: string; tareas: Tarea[]; mecanicos: { id: string; nombre: string }[] }) {
  const { pending, error, run } = useAccion();
  const [desc, setDesc] = useState("");
  const [mec, setMec] = useState(mecanicos[0]?.id ?? "");

  return (
    <div className="flex flex-col gap-3">
      {tareas.length === 0 && <p className="text-sm text-zinc-400">Todavía no hay tareas.</p>}
      <ul className="flex flex-col gap-2">
        {tareas.map((t) => (
          <li key={t.id} className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className={`font-medium ${t.estado === "realizada" ? "text-zinc-500 line-through" : "text-ink-900"}`}>{t.descripcion}</p>
              {t.nota && <p className="text-xs text-zinc-500">📝 {t.nota}</p>}
            </div>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:w-[26rem]">
              <select
                aria-label="Mecánico"
                className="input min-h-11"
                value={t.mecanico_id ?? ""}
                disabled={pending}
                onChange={(e) => run(() => asignarTareaAction(t.id, e.target.value || null))}
              >
                <option value="">Sin asignar</option>
                {mecanicos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
                {t.mecanico_id && !mecanicos.some((m) => m.id === t.mecanico_id) && (
                  <option value={t.mecanico_id}>{t.mecanico_nombre ?? "Mecánico dado de baja"}</option>
                )}
              </select>
              <select
                aria-label="Estado de la tarea"
                className="input min-h-11"
                value={t.estado}
                disabled={pending}
                onChange={(e) => run(() => setEstadoTareaAction(t.id, e.target.value))}
              >
                {ESTADOS_TAREA.map((e) => (
                  <option key={e} value={e}>
                    {ESTADO_TAREA_LABEL[e]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-ghost min-h-11 text-red-600"
                disabled={pending}
                aria-label="Eliminar tarea"
                onClick={() => window.confirm("¿Eliminar la tarea?") && run(() => eliminarTareaAction(t.id))}
              >
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>
      <form
        className="grid gap-2 rounded-lg border border-dashed border-zinc-300 p-3 sm:grid-cols-[1fr_12rem_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => crearTareaAction(ordenId, desc, mec || null), () => setDesc(""));
        }}
      >
        <input className="input min-h-11" placeholder="Nueva tarea (ej: cambio de pastillas)" value={desc} onChange={(e) => setDesc(e.target.value)} />
        <select aria-label="Asignar a" className="input min-h-11" value={mec} onChange={(e) => setMec(e.target.value)}>
          <option value="">Sin asignar</option>
          {mecanicos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-primary min-h-11" disabled={pending || !desc.trim()}>
          Agregar
        </button>
      </form>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

/* ---------- Servicios con valores ---------- */

function ServicioOrdenFila({ linea, pending, run }: { linea: ServicioOrdenAdmin; pending: boolean; run: ReturnType<typeof useAccion>["run"] }) {
  const [cant, setCant] = useState(String(linea.cantidad));
  const [precio, setPrecio] = useState(String(linea.precio_unitario));
  const dirty = Number(cant.replace(",", ".")) !== linea.cantidad || Number(precio || 0) !== linea.precio_unitario;
  return (
    <tr>
      <td className="font-medium text-ink-900">{linea.servicio_nombre}</td>
      <td className="text-right">
        <input aria-label="Cantidad" className="input min-h-11 w-20 text-right" inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value)} />
      </td>
      <td className="text-right">
        <input
          aria-label="Precio unitario"
          className="input min-h-11 w-28 text-right"
          inputMode="numeric"
          value={precio ? Number(precio).toLocaleString("es-CL") : ""}
          onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ""))}
        />
      </td>
      <td className="text-right font-medium tabular-nums">{formatCLP(subtotalItem(linea))}</td>
      <td className="whitespace-nowrap text-right">
        {dirty && (
          <button type="button" className="btn btn-secondary btn-sm" disabled={pending} onClick={() => run(() => actualizarServicioOrdenAction(linea.id, cant, precio || "0"))}>
            Guardar
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-sm text-red-600"
          disabled={pending}
          onClick={() => window.confirm("¿Quitar el servicio de la orden?") && run(() => quitarServicioOrdenAction(linea.id))}
        >
          Quitar
        </button>
      </td>
    </tr>
  );
}

export function ServiciosAdmin({ ordenId, lineas, catalogo }: { ordenId: string; lineas: ServicioOrdenAdmin[]; catalogo: ServicioAdmin[] }) {
  const { pending, error, run } = useAccion();
  const activos = catalogo.filter((s) => s.activo);
  const [serv, setServ] = useState("");
  const [cant, setCant] = useState("1");
  const [precio, setPrecio] = useState("");

  return (
    <div className="flex flex-col gap-3">
      {lineas.length === 0 ? (
        <p className="text-sm text-zinc-400">Sin servicios cargados.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200">
          <table className="table">
            <thead>
              <tr>
                <th>Servicio</th>
                <th className="text-right">Cant.</th>
                <th className="text-right">P. unit.</th>
                <th className="text-right">Subtotal</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lineas.map((l) => (
                <ServicioOrdenFila key={`${l.id}-${l.cantidad}-${l.precio_unitario}`} linea={l} pending={pending} run={run} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form
        className="grid gap-2 rounded-lg border border-dashed border-zinc-300 p-3 sm:grid-cols-[1fr_6rem_8rem_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => agregarServicioOrdenAction(ordenId, serv, cant, precio || null), () => {
            setServ("");
            setCant("1");
            setPrecio("");
          });
        }}
      >
        <select
          aria-label="Servicio"
          className="input min-h-11"
          value={serv}
          onChange={(e) => {
            setServ(e.target.value);
            const sv = activos.find((x) => x.id === e.target.value);
            setPrecio(sv ? String(sv.precio) : "");
          }}
        >
          <option value="">Agregar servicio del catálogo…</option>
          {activos.map((sv) => (
            <option key={sv.id} value={sv.id}>
              {sv.nombre}
            </option>
          ))}
        </select>
        <input aria-label="Cantidad" className="input min-h-11" inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value)} />
        <input
          aria-label="Precio unitario"
          className="input min-h-11"
          inputMode="numeric"
          placeholder="Precio"
          value={precio ? Number(precio).toLocaleString("es-CL") : ""}
          onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ""))}
        />
        <button type="submit" className="btn btn-primary min-h-11" disabled={pending || !serv}>
          Agregar
        </button>
      </form>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

/* ---------- Repuestos e insumos con valores ---------- */

export function ItemsAdmin({
  ordenId,
  items,
  productos,
  totales,
}: {
  ordenId: string;
  items: ItemAdmin[];
  productos: ProductoAdmin[];
  totales: TotalesOrden;
}) {
  const { pending, error, run } = useAccion();
  const activos = productos.filter((p) => p.activo);
  const [prod, setProd] = useState("");
  const [cant, setCant] = useState("1");
  const [precio, setPrecio] = useState("");
  const seleccionado = activos.find((p) => p.id === prod);

  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 ? (
        <p className="text-sm text-zinc-400">Sin repuestos ni insumos.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200">
          <table className="table">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="text-right">Cant.</th>
                <th className="text-right">P. unit.</th>
                <th className="text-right">Subtotal</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="font-medium text-ink-900">{it.producto_nombre}</td>
                  <td className="text-right tabular-nums">{formatCantidad(it.cantidad, it.unidad)}</td>
                  <td className="text-right tabular-nums">{formatCLP(it.precio_unitario)}</td>
                  <td className="text-right font-medium tabular-nums">{formatCLP(subtotalItem(it))}</td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-red-600"
                      disabled={pending}
                      onClick={() => window.confirm("¿Quitar el ítem? El stock se repone.") && run(() => quitarItemAction(it.id))}
                    >
                      Quitar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form
        className="grid gap-2 rounded-lg border border-dashed border-zinc-300 p-3 sm:grid-cols-[1fr_6rem_8rem_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => agregarItemAction(ordenId, prod, cant, precio || null), () => {
            setProd("");
            setCant("1");
            setPrecio("");
          });
        }}
      >
        <select
          aria-label="Producto"
          className="input min-h-11"
          value={prod}
          onChange={(e) => {
            setProd(e.target.value);
            const p = activos.find((x) => x.id === e.target.value);
            setPrecio(p ? String(p.precio_venta) : "");
          }}
        >
          <option value="">Agregar producto del inventario…</option>
          {activos.map((p) => (
            <option key={p.id} value={p.id} disabled={p.stock <= 0}>
              {p.nombre} — stock {formatCantidad(p.stock, p.unidad)}
            </option>
          ))}
        </select>
        <input aria-label="Cantidad" className="input min-h-11" inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value)} />
        <input
          aria-label="Precio unitario"
          className="input min-h-11"
          inputMode="numeric"
          placeholder="Precio"
          value={precio ? Number(precio).toLocaleString("es-CL") : ""}
          onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ""))}
        />
        <button type="submit" className="btn btn-primary min-h-11" disabled={pending || !prod}>
          Agregar
        </button>
        {seleccionado && (
          <p className="text-xs text-zinc-500 sm:col-span-4">
            Unidad: {seleccionado.unidad} · costo {formatCLP(seleccionado.precio_costo)} · venta {formatCLP(seleccionado.precio_venta)}
          </p>
        )}
      </form>
      {error && <p className="text-sm text-red-600">{error}</p>}

      <dl className="ml-auto grid w-full max-w-xs grid-cols-2 gap-1 text-sm">
        <dt className="text-zinc-500">Servicios</dt>
        <dd className="text-right tabular-nums">{formatCLP(totales.servicios)}</dd>
        <dt className="text-zinc-500">Repuestos</dt>
        <dd className="text-right tabular-nums">{formatCLP(totales.repuestos)}</dd>
        <dt className="text-zinc-500">Mano de obra</dt>
        <dd className="text-right tabular-nums">{formatCLP(totales.mano_obra)}</dd>
        <dt className="border-t border-zinc-200 pt-1 font-semibold text-ink-900">Total</dt>
        <dd className="border-t border-zinc-200 pt-1 text-right font-display text-lg font-semibold tabular-nums text-ink-900">{formatCLP(totales.total)}</dd>
      </dl>
    </div>
  );
}
