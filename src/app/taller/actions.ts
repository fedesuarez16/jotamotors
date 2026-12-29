"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseServer } from "@/lib/supabase";
import { checkSession } from "@/lib/taller/session";
import { buscarClientes, getVehiculoPorPatente, puedeVerOrden, type VehiculoConCliente } from "@/lib/taller/repo";
import {
  clean,
  esAdmin,
  normalizarPatente,
  parseCantidad,
  parseEstadoOrden,
  parseEstadoTarea,
  puedeCargarLineas,
  puedeOperarTarea,
  puedeEditarLineas,
  estadosPermitidos,
  validarIngreso,
  validarServicio,
} from "@/lib/taller/logic";
import { mensajeError } from "@/lib/taller/errores";
import { mismoNombre } from "@/lib/servicios";
import type { ClienteResumen, IngresoInput, Servicio } from "@/lib/taller/types";

export type ActionResult = { ok: true } | { ok: false; error: string };

const db = () => getSupabaseServer();
const UUID_RE = /^[0-9a-f-]{36}$/;

function refrescar(ordenId?: string) {
  revalidatePath("/taller", "layout");
  if (ordenId) revalidatePath(`/taller/ordenes/${ordenId}`);
}

/* ---------- Búsquedas para el formulario de ingreso (admin y mecánico) ---------- */

export async function buscarVehiculoAction(patente: string): Promise<VehiculoConCliente | null> {
  const s = await checkSession();
  if (!s.ok) return null;
  const p = normalizarPatente(patente);
  if (!p) return null;
  try {
    return await getVehiculoPorPatente(p);
  } catch {
    return null;
  }
}

export async function buscarClientesTallerAction(q: string): Promise<ClienteResumen[]> {
  const s = await checkSession();
  if (!s.ok) return [];
  return buscarClientes(q);
}

/* ---------- Alta rápida de servicio desde el ingreso o la orden (admin y mecánico) ---------- */

/** Entra al catálogo activo y a $0: el precio lo pone el admin. Si ya existe, devuelve el existente. */
export async function crearServicioRapidoAction(
  nombre: string
): Promise<{ ok: true; servicio: Servicio } | { ok: false; error: string }> {
  const s = await checkSession();
  if (!s.ok) return s;
  const v = validarServicio({ nombre: String(nombre ?? "").replace(/\s+/g, " "), precio: 0 });
  if (!v.ok) return v;

  const { data: actuales, error: leerErr } = await db().from("taller_servicios_sin_precio").select("id, nombre, categoria, activo");
  if (leerErr) return { ok: false, error: mensajeError(leerErr) };
  const iguales = ((actuales ?? []) as Servicio[]).filter((x) => mismoNombre(x.nombre, v.value.nombre));
  const activo = iguales.find((x) => x.activo);
  if (activo) return { ok: true, servicio: activo };
  if (iguales.length) return { ok: false, error: "Ese servicio existe pero está desactivado: el administrador lo activa en Taller → Servicios" };

  // Sin precio en el select: la respuesta también llega al mecánico.
  const { data, error } = await db().from("taller_servicios").insert(v.value).select("id, nombre, categoria, activo").single();
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar();
  return { ok: true, servicio: data as Servicio };
}

/* ---------- Ingreso: crea cliente/vehículo si hace falta, ficha y orden ---------- */

export async function crearIngresoAction(
  input: IngresoInput
): Promise<{ ok: true; ordenId: string; numero: number } | { ok: false; error: string }> {
  const s = await checkSession();
  if (!s.ok) return s;
  const valid = validarIngreso(input);
  if (!valid.ok) return valid;
  const v = valid.value;
  const autor = { created_by: s.session.userId, created_by_nombre: s.session.nombre };
  const now = new Date().toISOString();

  // 1) Cliente: el existente elegido, o uno nuevo en la tabla clientes del CRM.
  let clienteId = v.cliente_id;
  if (clienteId) {
    const { data, error } = await db().from("clientes").select("id").eq("id", clienteId).maybeSingle();
    if (error) return { ok: false, error: mensajeError(error) };
    if (!data) return { ok: false, error: "El cliente elegido no existe" };
  } else if (v.cliente_nuevo) {
    const nuevo = v.cliente_nuevo;
    if (nuevo.email) {
      const { data } = await db().from("clientes").select("id").eq("email", nuevo.email).maybeSingle();
      if (data) clienteId = data.id as string;
    }
    if (!clienteId) {
      const { data, error } = await db()
        .from("clientes")
        .insert({ ...nuevo, fuente: "taller", extra: {}, updated_at: now })
        .select("id")
        .single();
      if (error) return { ok: false, error: mensajeError(error) };
      clienteId = data.id as string;
    }
  }

  // 2) Vehículo por patente: se actualizan datos/kilometraje y dueño si cambió.
  const existente = await getVehiculoPorPatente(v.patente).catch(() => null);
  let vehiculoId: string;
  if (existente) {
    vehiculoId = existente.id;
    const update: Record<string, unknown> = { updated_at: now };
    if (v.vehiculo.marca) update.marca = v.vehiculo.marca;
    if (v.vehiculo.modelo) update.modelo = v.vehiculo.modelo;
    if (v.vehiculo.anio) update.anio = v.vehiculo.anio;
    if (v.kilometraje !== null && v.kilometraje >= (existente.kilometraje ?? 0)) update.kilometraje = v.kilometraje;
    if (clienteId && clienteId !== existente.cliente_id) update.cliente_id = clienteId;
    const { error } = await db().from("taller_vehiculos").update(update).eq("id", vehiculoId);
    if (error) return { ok: false, error: mensajeError(error) };
  } else {
    const { data, error } = await db()
      .from("taller_vehiculos")
      .insert({ patente: v.patente, ...v.vehiculo, kilometraje: v.kilometraje, cliente_id: clienteId })
      .select("id")
      .single();
    if (error) return { ok: false, error: mensajeError(error) };
    vehiculoId = data.id as string;
  }

  // 3) Ficha de ingreso
  const { data: ficha, error: fichaErr } = await db()
    .from("taller_fichas_ingreso")
    .insert({
      vehiculo_id: vehiculoId,
      tipo: v.tipo,
      kilometraje: v.kilometraje,
      combustible: v.combustible,
      testigos: v.testigos,
      testigo_otro: v.testigo_otro,
      danos: v.danos,
      observaciones: v.observaciones,
      ...autor,
    })
    .select("id")
    .single();
  if (fichaErr) return { ok: false, error: mensajeError(fichaErr) };

  // 4) Orden de trabajo (se crea siempre al guardar la ficha)
  const { data: orden, error: ordenErr } = await db()
    .from("taller_ordenes")
    .insert({
      vehiculo_id: vehiculoId,
      cliente_id: clienteId,
      ficha_id: ficha.id,
      tipo_ingreso: v.tipo,
      problema: v.problema,
      kilometraje: v.kilometraje,
      // El mecánico que recibe el auto queda asignado; el admin lo puede cambiar en la orden.
      mecanico_id: s.session.rol === "mecanico" ? s.session.userId : null,
      ...autor,
    })
    .select("id, numero")
    .single();
  if (ordenErr) {
    await db().from("taller_fichas_ingreso").delete().eq("id", ficha.id); // compensación
    return { ok: false, error: mensajeError(ordenErr) };
  }

  // 5) Servicios elegidos en el ingreso: sólo activos, con el precio del catálogo.
  if (v.servicios.length) {
    const { data: srvs, error: srvErr } = await db()
      .from("taller_servicios")
      .select("id, precio")
      .in("id", v.servicios)
      .eq("activo", true);
    const lineas = (srvs ?? []).map((srv) => ({
      orden_id: orden.id,
      servicio_id: srv.id,
      cantidad: 1,
      precio_unitario: Math.round(Number(srv.precio)),
      agregado_por: s.session.userId,
    }));
    const insErr = srvErr ?? (lineas.length ? (await db().from("taller_orden_servicios").insert(lineas)).error : null);
    if (insErr) {
      // compensación: sin servicios la orden quedaría incompleta
      await db().from("taller_ordenes").delete().eq("id", orden.id);
      await db().from("taller_fichas_ingreso").delete().eq("id", ficha.id);
      return { ok: false, error: mensajeError(insErr) };
    }
  }

  refrescar();
  return { ok: true, ordenId: orden.id as string, numero: Number(orden.numero) };
}

/* ---------- Orden (admin) ---------- */

/** Admin: cualquier estado. Mecánico asignado: hasta "terminada", mientras no esté entregada. */
export async function cambiarEstadoOrdenAction(ordenId: string, estado: string): Promise<ActionResult> {
  const s = await checkSession();
  if (!s.ok) return s;
  const e = parseEstadoOrden(estado);
  if (!UUID_RE.test(ordenId) || !e) return { ok: false, error: "Estado inválido" };
  if (!esAdmin(s.session)) {
    const orden = await ordenParaCarga(ordenId);
    if (!orden) return { ok: false, error: "La orden no existe" };
    if (!estadosPermitidos(s.session, orden).includes(e))
      return { ok: false, error: e === "entregada" ? "Sólo el admin puede marcar la orden como entregada" : "No podés cambiar el estado de esta orden" };
  }
  const { error } = await db()
    .from("taller_ordenes")
    .update({ estado: e, entregada_at: e === "entregada" ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
    .eq("id", ordenId);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(ordenId);
  return { ok: true };
}

export async function actualizarOrdenAction(
  ordenId: string,
  input: { problema?: string | null; diagnostico?: string | null; mano_obra?: string | number | null }
): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  if (!UUID_RE.test(ordenId)) return { ok: false, error: "Orden inválida" };
  const mano = Number(String(input.mano_obra ?? "0").replace(/[.\s$]/g, "") || 0);
  if (!Number.isFinite(mano) || mano < 0) return { ok: false, error: "Mano de obra inválida" };
  const { error } = await db()
    .from("taller_ordenes")
    .update({
      problema: clean(input.problema),
      diagnostico: clean(input.diagnostico),
      mano_obra: Math.round(mano),
      updated_at: new Date().toISOString(),
    })
    .eq("id", ordenId);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(ordenId);
  return { ok: true };
}

/* ---------- Tareas ---------- */

export async function crearTareaAction(ordenId: string, descripcion: string, mecanicoId: string | null): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  const desc = clean(descripcion);
  if (!UUID_RE.test(ordenId)) return { ok: false, error: "Orden inválida" };
  if (!desc) return { ok: false, error: "Describí la tarea" };
  const { error } = await db()
    .from("taller_tareas")
    .insert({ orden_id: ordenId, descripcion: desc, mecanico_id: mecanicoId && UUID_RE.test(mecanicoId) ? mecanicoId : null });
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(ordenId);
  return { ok: true };
}

export async function asignarMecanicoOrdenAction(ordenId: string, mecanicoId: string | null): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  if (!UUID_RE.test(ordenId)) return { ok: false, error: "Orden inválida" };
  const id = mecanicoId && UUID_RE.test(mecanicoId) ? mecanicoId : null;
  if (id) {
    const { data: mec } = await db().from("taller_usuarios").select("id").eq("id", id).eq("rol", "mecanico").maybeSingle();
    if (!mec) return { ok: false, error: "El mecánico elegido no existe" };
  }
  const { error } = await db().from("taller_ordenes").update({ mecanico_id: id, updated_at: new Date().toISOString() }).eq("id", ordenId);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(ordenId);
  return { ok: true };
}

export async function asignarTareaAction(tareaId: string, mecanicoId: string | null): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  const { data, error } = await db()
    .from("taller_tareas")
    .update({ mecanico_id: mecanicoId && UUID_RE.test(mecanicoId) ? mecanicoId : null, updated_at: new Date().toISOString() })
    .eq("id", tareaId)
    .select("orden_id")
    .maybeSingle();
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(data?.orden_id as string | undefined);
  return { ok: true };
}

export async function eliminarTareaAction(tareaId: string): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  const { data, error } = await db().from("taller_tareas").delete().eq("id", tareaId).select("orden_id").maybeSingle();
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(data?.orden_id as string | undefined);
  return { ok: true };
}

async function tareaOperable(tareaId: string) {
  const s = await checkSession();
  if (!s.ok) return s;
  if (!UUID_RE.test(tareaId)) return { ok: false as const, error: "Tarea inválida" };
  const { data, error } = await db().from("taller_tareas").select("id, orden_id, mecanico_id").eq("id", tareaId).maybeSingle();
  if (error) return { ok: false as const, error: mensajeError(error) };
  if (!data || !puedeOperarTarea(s.session, { mecanico_id: (data.mecanico_id as string) ?? null }))
    return { ok: false as const, error: "Esta tarea no está asignada a vos" };
  return { ok: true as const, ordenId: data.orden_id as string };
}

/** Admin o el mecánico asignado. */
export async function setEstadoTareaAction(tareaId: string, estado: string): Promise<ActionResult> {
  const e = parseEstadoTarea(estado);
  if (!e) return { ok: false, error: "Estado inválido" };
  const t = await tareaOperable(tareaId);
  if (!t.ok) return t;
  const { error } = await db()
    .from("taller_tareas")
    .update({ estado: e, realizada_at: e === "realizada" ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
    .eq("id", tareaId);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(t.ordenId);
  return { ok: true };
}

/** Admin o el mecánico asignado. */
export async function setNotaTareaAction(tareaId: string, nota: string): Promise<ActionResult> {
  const t = await tareaOperable(tareaId);
  if (!t.ok) return t;
  const { error } = await db()
    .from("taller_tareas")
    .update({ nota: clean(nota)?.slice(0, 1000) ?? null, updated_at: new Date().toISOString() })
    .eq("id", tareaId);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(t.ordenId);
  return { ok: true };
}

/* ---------- Servicios, repuestos e insumos de la orden ----------
   Admin: todo, con precios. Mecánico: sólo agrega (con tarea propia, orden no entregada) y quita lo que
   cargó él. El precio SIEMPRE lo resuelve el server; el que mande un mecánico se ignora.
   El stock lo mueve el trigger de la DB. */

async function ordenParaCarga(ordenId: string) {
  const { data: orden, error } = await db().from("taller_ordenes").select("estado, mecanico_id").eq("id", ordenId).maybeSingle();
  if (error || !orden) return null;
  return { estado: orden.estado as string, mecanico_id: (orden.mecanico_id as string) ?? null };
}

/** Precio manual sólo para admin; cualquier otro caso → null (usa el del catálogo). */
function precioManual(esAdmin: boolean, raw: string | number | null | undefined): { ok: true; precio: number | null } | { ok: false; error: string } {
  if (!esAdmin || raw === null || raw === undefined || raw === "") return { ok: true, precio: null };
  const n = Number(String(raw).replace(/[.\s$]/g, ""));
  if (!Number.isFinite(n) || n < 0) return { ok: false, error: "Precio inválido" };
  return { ok: true, precio: Math.round(n) };
}

export async function agregarItemAction(
  ordenId: string,
  productoId: string,
  cantidad: string | number,
  precioUnitario?: string | number | null
): Promise<ActionResult> {
  const s = await checkSession();
  if (!s.ok) return s;
  if (!UUID_RE.test(ordenId) || !UUID_RE.test(productoId)) return { ok: false, error: "Elegí un producto" };
  const cant = parseCantidad(cantidad);
  if (!cant) return { ok: false, error: "Cantidad inválida" };
  const orden = await ordenParaCarga(ordenId);
  if (!orden) return { ok: false, error: "La orden no existe" };
  if (!puedeCargarLineas(s.session, orden)) return { ok: false, error: "No podés cargar ítems en esta orden" };

  const manual = precioManual(esAdmin(s.session), precioUnitario);
  if (!manual.ok) return manual;
  const { data: prod, error: prodErr } = await db().from("taller_productos").select("precio_venta, activo").eq("id", productoId).maybeSingle();
  if (prodErr || !prod) return { ok: false, error: "El producto no existe" };
  if (!prod.activo) return { ok: false, error: "El producto está dado de baja" };
  const precio = manual.precio ?? Number(prod.precio_venta);

  const { error } = await db()
    .from("taller_orden_items")
    .insert({ orden_id: ordenId, producto_id: productoId, cantidad: cant, precio_unitario: Math.round(precio), agregado_por: s.session.userId });
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(ordenId);
  revalidatePath("/taller/inventario");
  return { ok: true };
}

export async function agregarServicioOrdenAction(
  ordenId: string,
  servicioId: string,
  cantidad: string | number,
  precioUnitario?: string | number | null
): Promise<ActionResult> {
  const s = await checkSession();
  if (!s.ok) return s;
  if (!UUID_RE.test(ordenId) || !UUID_RE.test(servicioId)) return { ok: false, error: "Elegí un servicio" };
  const cant = parseCantidad(cantidad);
  if (!cant) return { ok: false, error: "Cantidad inválida" };
  const orden = await ordenParaCarga(ordenId);
  if (!orden) return { ok: false, error: "La orden no existe" };
  if (!puedeCargarLineas(s.session, orden)) return { ok: false, error: "No podés cargar servicios en esta orden" };

  const manual = precioManual(esAdmin(s.session), precioUnitario);
  if (!manual.ok) return manual;
  const { data: srv, error: srvErr } = await db().from("taller_servicios").select("precio, activo").eq("id", servicioId).maybeSingle();
  if (srvErr || !srv) return { ok: false, error: "El servicio no existe" };
  if (!srv.activo) return { ok: false, error: "El servicio está desactivado" };
  const precio = manual.precio ?? Number(srv.precio);

  const { error } = await db()
    .from("taller_orden_servicios")
    .insert({ orden_id: ordenId, servicio_id: servicioId, cantidad: cant, precio_unitario: Math.round(precio), agregado_por: s.session.userId });
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(ordenId);
  return { ok: true };
}

export async function actualizarItemAction(
  itemId: string,
  cantidad: string | number,
  precioUnitario: string | number
): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  const cant = parseCantidad(cantidad);
  const precio = Number(String(precioUnitario).replace(/[.\s$]/g, ""));
  if (!cant) return { ok: false, error: "Cantidad inválida" };
  if (!Number.isFinite(precio) || precio < 0) return { ok: false, error: "Precio inválido" };
  const { data, error } = await db()
    .from("taller_orden_items")
    .update({ cantidad: cant, precio_unitario: Math.round(precio) })
    .eq("id", itemId)
    .select("orden_id")
    .maybeSingle();
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(data?.orden_id as string | undefined);
  return { ok: true };
}

export async function actualizarServicioOrdenAction(
  lineaId: string,
  cantidad: string | number,
  precioUnitario: string | number
): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  if (!UUID_RE.test(lineaId)) return { ok: false, error: "Línea inválida" };
  const cant = parseCantidad(cantidad);
  const precio = Number(String(precioUnitario).replace(/[.\s$]/g, ""));
  if (!cant) return { ok: false, error: "Cantidad inválida" };
  if (!Number.isFinite(precio) || precio < 0) return { ok: false, error: "Precio inválido" };
  const { data, error } = await db()
    .from("taller_orden_servicios")
    .update({ cantidad: cant, precio_unitario: Math.round(precio) })
    .eq("id", lineaId)
    .select("orden_id")
    .maybeSingle();
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(data?.orden_id as string | undefined);
  return { ok: true };
}

type TablaLinea = "taller_orden_items" | "taller_orden_servicios";

/** Lee la línea y verifica que la sesión pueda editarla. Admin: cualquiera. Mecánico: el asignado, antes de entregar. */
async function lineaEditable(tabla: TablaLinea, lineaId: string) {
  const s = await checkSession();
  if (!s.ok) return s;
  if (!UUID_RE.test(lineaId)) return { ok: false as const, error: "Línea inválida" };
  const { data: linea, error } = await db().from(tabla).select("orden_id").eq("id", lineaId).maybeSingle();
  if (error) return { ok: false as const, error: mensajeError(error) };
  if (!linea) return { ok: false as const, error: "La línea ya no existe" };
  const ordenId = linea.orden_id as string;
  const orden = await ordenParaCarga(ordenId);
  if (!orden || !puedeEditarLineas(s.session, orden))
    return { ok: false as const, error: "Sólo el mecánico asignado puede editar esta orden, mientras no esté entregada" };
  return { ok: true as const, ordenId };
}

/** Quita una línea (repuesto o servicio). El stock de repuestos se repone por trigger. */
async function quitarLinea(tabla: TablaLinea, lineaId: string): Promise<ActionResult> {
  const l = await lineaEditable(tabla, lineaId);
  if (!l.ok) return l.error === "La línea ya no existe" ? { ok: true } : l;
  const { error } = await db().from(tabla).delete().eq("id", lineaId);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(l.ordenId);
  revalidatePath("/taller/inventario");
  return { ok: true };
}

/** Cambia SÓLO la cantidad de una línea (sin tocar precios): lo usa el mecánico. El stock se ajusta por trigger. */
async function cambiarCantidadLinea(tabla: TablaLinea, lineaId: string, cantidad: string | number): Promise<ActionResult> {
  const l = await lineaEditable(tabla, lineaId);
  if (!l.ok) return l;
  const cant = parseCantidad(cantidad);
  if (!cant) return { ok: false, error: "Cantidad inválida" };
  const { error } = await db().from(tabla).update({ cantidad: cant }).eq("id", lineaId);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(l.ordenId);
  revalidatePath("/taller/inventario");
  return { ok: true };
}

export async function cambiarCantidadItemAction(itemId: string, cantidad: string | number): Promise<ActionResult> {
  return cambiarCantidadLinea("taller_orden_items", itemId, cantidad);
}

export async function cambiarCantidadServicioAction(lineaId: string, cantidad: string | number): Promise<ActionResult> {
  return cambiarCantidadLinea("taller_orden_servicios", lineaId, cantidad);
}

/** Checkbox "realizado" de un servicio: admin o el mecánico asignado, antes de entregar. */
export async function setServicioRealizadoAction(lineaId: string, realizado: boolean): Promise<ActionResult> {
  const l = await lineaEditable("taller_orden_servicios", lineaId);
  if (!l.ok) return l;
  const { error } = await db().from("taller_orden_servicios").update({ realizado: realizado === true }).eq("id", lineaId);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(l.ordenId);
  return { ok: true };
}

export async function quitarItemAction(itemId: string): Promise<ActionResult> {
  return quitarLinea("taller_orden_items", itemId);
}

export async function quitarServicioOrdenAction(lineaId: string): Promise<ActionResult> {
  return quitarLinea("taller_orden_servicios", lineaId);
}

/* ---------- Fotos ---------- */

export async function eliminarFotoAction(fotoId: string): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  const { data, error } = await db().from("taller_fotos").delete().eq("id", fotoId).select("orden_id, storage_path").maybeSingle();
  if (error) return { ok: false, error: mensajeError(error) };
  if (data) await db().storage.from("taller-fotos").remove([data.storage_path as string]);
  refrescar(data?.orden_id as string | undefined);
  return { ok: true };
}

export async function comentarFotoAction(fotoId: string, comentario: string): Promise<ActionResult> {
  const s = await checkSession();
  if (!s.ok) return s;
  const { data } = await db().from("taller_fotos").select("orden_id, created_by").eq("id", fotoId).maybeSingle();
  if (!data) return { ok: false, error: "La foto no existe" };
  const propia = data.created_by === s.session.userId;
  if (s.session.rol !== "admin" && !(propia && (await puedeVerOrden(s.session, data.orden_id as string))))
    return { ok: false, error: "No podés editar esta foto" };
  const { error } = await db().from("taller_fotos").update({ comentario: clean(comentario) }).eq("id", fotoId);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar(data.orden_id as string);
  return { ok: true };
}
