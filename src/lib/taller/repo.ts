// Capa de datos del módulo Taller. Única puerta a las tablas taller_* desde la app.
//
// Regla de precios: con sesión de mecánico NUNCA se seleccionan columnas de dinero.
// Los ítems salen de la vista taller_orden_items_sin_precio, las órdenes se piden sin
// mano_obra y el DTO final pasa por asegurarSinPrecios() antes de devolverse.
import { getSupabaseServer } from "@/lib/supabase";
import { mensajeError } from "./errores";
import {
  asegurarSinPrecios,
  bajoStock,
  calcularTotalesOrden,
  progresoTareas,
  sanitizarBusqueda,
  toItemMecanico,
  toServicioMecanico,
} from "./logic";
import { ordenarComoCotizaciones } from "@/lib/servicios";
import type {
  ClienteResumen,
  EstadoOrden,
  FichaIngreso,
  Foto,
  ItemAdmin,
  ItemMecanico,
  MovimientoStock,
  OrdenAdmin,
  OrdenDetalle,
  OrdenMecanico,
  OrdenResumen,
  Producto,
  ProductoAdmin,
  ProductoSelector,
  Servicio,
  ServicioAdmin,
  ServicioOrdenAdmin,
  ServicioOrdenMecanico,
  TallerSession,
  TallerUsuario,
  Tarea,
  Vehiculo,
} from "./types";

type Row = Record<string, unknown>;

const db = () => getSupabaseServer();

function one<T>(value: unknown): T | null {
  if (Array.isArray(value)) return (value[0] as T) ?? null;
  return (value as T) ?? null;
}

function fail(context: string, error: { message: string; code?: string } | null): never {
  throw new Error(`${context}: ${mensajeError(error)}`);
}

/* ---------- Selects ---------- */

const VEHICULO_COLS = "id, patente, marca, modelo, anio, kilometraje, cliente_id, created_at";
const CLIENTE_COLS = "id, nombre, apellido, telefono, email, rut";
const FICHA_COLS = "id, tipo, kilometraje, combustible, testigos, testigo_otro, danos, observaciones, created_by_nombre, created_at";
// Columnas de orden SIN dinero. mano_obra se agrega sólo en el camino admin.
const ORDEN_COLS_BASE =
  `id, numero, estado, tipo_ingreso, problema, diagnostico, kilometraje, created_by, created_by_nombre, created_at, entregada_at, ` +
  `vehiculo:taller_vehiculos(${VEHICULO_COLS}), cliente:clientes(${CLIENTE_COLS}), ficha:taller_fichas_ingreso(${FICHA_COLS})`;
const TAREA_COLS = "id, orden_id, descripcion, mecanico_id, estado, nota, realizada_at, created_at, mecanico:taller_usuarios(nombre)";
const FOTO_COLS = "id, orden_id, tarea_id, etapa, comentario, created_by_nombre, created_at";

function mapTarea(r: Row): Tarea {
  return {
    id: r.id as string,
    orden_id: r.orden_id as string,
    descripcion: r.descripcion as string,
    mecanico_id: (r.mecanico_id as string) ?? null,
    mecanico_nombre: one<{ nombre: string }>(r.mecanico)?.nombre ?? null,
    estado: r.estado as Tarea["estado"],
    nota: (r.nota as string) ?? null,
    realizada_at: (r.realizada_at as string) ?? null,
    created_at: r.created_at as string,
  };
}

function nombreCliente(c: { nombre?: string | null; apellido?: string | null } | null): string | null {
  if (!c) return null;
  return [c.nombre, c.apellido].filter(Boolean).join(" ") || null;
}

export function etiquetaVehiculo(v: { marca?: string | null; modelo?: string | null; anio?: number | null } | null): string {
  if (!v) return "";
  return [v.marca, v.modelo, v.anio].filter(Boolean).join(" ");
}

/* ---------- Permisos sobre órdenes ---------- */

/** Mecánico: puede ver una orden si tiene alguna tarea asignada en ella o si la creó él. */
export async function puedeVerOrden(s: TallerSession, ordenId: string): Promise<boolean> {
  if (s.rol === "admin") return true;
  if (!s.userId) return false;
  const [{ count }, { data: orden }] = await Promise.all([
    db().from("taller_tareas").select("id", { count: "exact", head: true }).eq("orden_id", ordenId).eq("mecanico_id", s.userId),
    db().from("taller_ordenes").select("created_by").eq("id", ordenId).maybeSingle(),
  ]);
  return (count ?? 0) > 0 || orden?.created_by === s.userId;
}

/* ---------- Detalle de orden ---------- */

export async function getOrden(s: TallerSession, id: string): Promise<OrdenDetalle | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  if (!(await puedeVerOrden(s, id))) return null;
  const esAdmin = s.rol === "admin";

  const ordenCols = esAdmin ? `${ORDEN_COLS_BASE}, mano_obra` : ORDEN_COLS_BASE;
  let tareasQ = db().from("taller_tareas").select(TAREA_COLS).eq("orden_id", id).order("created_at");
  if (!esAdmin) tareasQ = tareasQ.eq("mecanico_id", s.userId as string);

  const [ordenRes, tareasRes, fotosRes] = await Promise.all([
    db().from("taller_ordenes").select(ordenCols).eq("id", id).maybeSingle(),
    tareasQ,
    db().from("taller_fotos").select(FOTO_COLS).eq("orden_id", id).order("created_at"),
  ]);
  if (ordenRes.error) fail("No se pudo leer la orden", ordenRes.error);
  if (!ordenRes.data) return null;
  if (tareasRes.error) fail("No se pudieron leer las tareas", tareasRes.error);
  if (fotosRes.error) fail("No se pudieron leer las fotos", fotosRes.error);

  const o = ordenRes.data as unknown as Row;
  const ficha = one<FichaIngreso>(o.ficha);
  const base = {
    id: o.id as string,
    numero: Number(o.numero),
    estado: o.estado as EstadoOrden,
    tipo_ingreso: o.tipo_ingreso as OrdenAdmin["tipo_ingreso"],
    problema: (o.problema as string) ?? null,
    diagnostico: (o.diagnostico as string) ?? null,
    kilometraje: (o.kilometraje as number) ?? null,
    created_by: (o.created_by as string) ?? null,
    created_by_nombre: (o.created_by_nombre as string) ?? null,
    created_at: o.created_at as string,
    entregada_at: (o.entregada_at as string) ?? null,
    vehiculo: one<Vehiculo>(o.vehiculo) as Vehiculo,
    cliente: one<ClienteResumen>(o.cliente),
    ficha: ficha ? { ...ficha, testigos: ficha.testigos ?? [], danos: ficha.danos ?? [] } : null,
    tareas: ((tareasRes.data ?? []) as Row[]).map(mapTarea),
    fotos: (fotosRes.data ?? []) as Foto[],
  };

  if (esAdmin) {
    const { data, error } = await db()
      .from("taller_orden_items")
      .select("id, producto_id, cantidad, precio_unitario, agregado_por, producto:taller_productos(nombre, unidad)")
      .eq("orden_id", id)
      .order("created_at");
    if (error) fail("No se pudieron leer los repuestos", error);
    const items: ItemAdmin[] = ((data ?? []) as Row[]).map((r) => {
      const p = one<{ nombre: string; unidad: string }>(r.producto);
      return {
        id: r.id as string,
        producto_id: r.producto_id as string,
        producto_nombre: p?.nombre ?? "",
        unidad: p?.unidad ?? "",
        cantidad: Number(r.cantidad),
        precio_unitario: Number(r.precio_unitario),
        agregado_por: (r.agregado_por as string) ?? null,
      };
    });
    const { data: srv, error: srvErr } = await db()
      .from("taller_orden_servicios")
      .select("id, servicio_id, cantidad, precio_unitario, agregado_por, servicio:taller_servicios(nombre)")
      .eq("orden_id", id)
      .order("created_at");
    if (srvErr) fail("No se pudieron leer los servicios", srvErr);
    const servicios: ServicioOrdenAdmin[] = ((srv ?? []) as Row[]).map((r) => ({
      id: r.id as string,
      servicio_id: r.servicio_id as string,
      servicio_nombre: one<{ nombre: string }>(r.servicio)?.nombre ?? "",
      cantidad: Number(r.cantidad),
      precio_unitario: Number(r.precio_unitario),
      agregado_por: (r.agregado_por as string) ?? null,
    }));
    const mano_obra = Number(o.mano_obra ?? 0);
    return { ...base, vista: "admin", items, servicios, mano_obra, totales: calcularTotalesOrden(items, mano_obra, servicios) };
  }

  const [itemsRows, serviciosRows] = await Promise.all([itemsSinPrecio([id]), serviciosOrdenSinPrecio([id])]);
  const items = itemsRows.map(toItemMecanico);
  const servicios = serviciosRows.map(toServicioMecanico);
  const orden: OrdenMecanico = { ...base, vista: "mecanico", items, servicios };
  return asegurarSinPrecios(orden);
}

/** Ítems desde la vista sin columnas de precio. */
async function itemsSinPrecio(ordenIds: string[]): Promise<(ItemMecanico & { orden_id: string })[]> {
  if (ordenIds.length === 0) return [];
  const { data, error } = await db()
    .from("taller_orden_items_sin_precio")
    .select("id, orden_id, producto_id, producto_nombre, unidad, cantidad, agregado_por")
    .in("orden_id", ordenIds)
    .order("created_at");
  if (error) fail("No se pudieron leer los insumos", error);
  return ((data ?? []) as Row[]).map((r) => ({
    ...toItemMecanico(r as unknown as Parameters<typeof toItemMecanico>[0]),
    orden_id: r.orden_id as string,
  }));
}

/** Servicios de la orden desde la vista sin columnas de precio. */
async function serviciosOrdenSinPrecio(ordenIds: string[]): Promise<(ServicioOrdenMecanico & { orden_id: string })[]> {
  if (ordenIds.length === 0) return [];
  const { data, error } = await db()
    .from("taller_orden_servicios_sin_precio")
    .select("id, orden_id, servicio_id, servicio_nombre, cantidad, agregado_por")
    .in("orden_id", ordenIds)
    .order("created_at");
  if (error) fail("No se pudieron leer los servicios", error);
  return ((data ?? []) as Row[]).map((r) => ({
    ...toServicioMecanico(r as unknown as Parameters<typeof toServicioMecanico>[0]),
    orden_id: r.orden_id as string,
  }));
}

/* ---------- Listados de órdenes (admin) ---------- */

const RESUMEN_COLS =
  "id, numero, estado, tipo_ingreso, problema, created_at, mano_obra, " +
  "vehiculo:taller_vehiculos(patente, marca, modelo, anio), cliente:clientes(nombre, apellido), " +
  "tareas:taller_tareas(estado, mecanico:taller_usuarios(nombre)), items:taller_orden_items(cantidad, precio_unitario), servicios:taller_orden_servicios(cantidad, precio_unitario)";

function mapResumen(r: Row): OrdenResumen {
  const v = one<{ patente: string; marca: string | null; modelo: string | null; anio: number | null }>(r.vehiculo);
  const tareas = ((r.tareas as Row[]) ?? []).map((t) => ({
    estado: t.estado as string,
    mecanico: one<{ nombre: string }>(t.mecanico)?.nombre ?? null,
  }));
  const items = ((r.items as Row[]) ?? []).map((i) => ({ cantidad: Number(i.cantidad), precio_unitario: Number(i.precio_unitario) }));
  const servicios = ((r.servicios as Row[]) ?? []).map((i) => ({ cantidad: Number(i.cantidad), precio_unitario: Number(i.precio_unitario) }));
  return {
    id: r.id as string,
    numero: Number(r.numero),
    estado: r.estado as EstadoOrden,
    tipo_ingreso: r.tipo_ingreso as OrdenResumen["tipo_ingreso"],
    problema: (r.problema as string) ?? null,
    created_at: r.created_at as string,
    patente: v?.patente ?? "",
    vehiculo_label: etiquetaVehiculo(v),
    cliente_nombre: nombreCliente(one(r.cliente)),
    mecanicos: [...new Set(tareas.map((t) => t.mecanico).filter((m): m is string => Boolean(m)))],
    progreso: progresoTareas(tareas),
    total: calcularTotalesOrden(items, Number(r.mano_obra ?? 0), servicios).total,
  };
}

/** Kanban: órdenes abiertas + entregadas de los últimos 7 días. Sólo admin. */
export async function listOrdenesKanban(): Promise<OrdenResumen[]> {
  const desde = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data, error } = await db()
    .from("taller_ordenes")
    .select(RESUMEN_COLS)
    .or(`estado.neq.entregada,entregada_at.gte.${desde}`)
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) fail("No se pudieron leer las órdenes", error);
  return ((data ?? []) as unknown as Row[]).map(mapResumen);
}

export interface FiltrosOrdenes {
  estado?: EstadoOrden | null;
  desde?: string | null; // yyyy-mm-dd
  hasta?: string | null;
  mecanico?: string | null;
  patente?: string | null;
}

export async function listOrdenes(f: FiltrosOrdenes): Promise<OrdenResumen[]> {
  let q = db().from("taller_ordenes").select(RESUMEN_COLS).order("created_at", { ascending: false }).limit(200);
  if (f.estado) q = q.eq("estado", f.estado);
  if (f.desde && /^\d{4}-\d{2}-\d{2}$/.test(f.desde)) q = q.gte("created_at", `${f.desde}T00:00:00`);
  if (f.hasta && /^\d{4}-\d{2}-\d{2}$/.test(f.hasta)) q = q.lte("created_at", `${f.hasta}T23:59:59.999`);

  if (f.patente) {
    const term = sanitizarBusqueda(f.patente).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (term) {
      const { data, error } = await db().from("taller_vehiculos").select("id").ilike("patente", `%${term}%`).limit(200);
      if (error) fail("No se pudo filtrar por patente", error);
      const ids = (data ?? []).map((v) => v.id as string);
      if (ids.length === 0) return [];
      q = q.in("vehiculo_id", ids);
    }
  }
  if (f.mecanico && /^[0-9a-f-]{36}$/.test(f.mecanico)) {
    const { data, error } = await db().from("taller_tareas").select("orden_id").eq("mecanico_id", f.mecanico).limit(1000);
    if (error) fail("No se pudo filtrar por mecánico", error);
    const ids = [...new Set((data ?? []).map((t) => t.orden_id as string))];
    if (ids.length === 0) return [];
    q = q.in("id", ids);
  }

  const { data, error } = await q;
  if (error) fail("No se pudieron leer las órdenes", error);
  return ((data ?? []) as unknown as Row[]).map(mapResumen);
}

/* ---------- Panel de mecánico ---------- */

export interface GrupoTareas {
  orden_id: string;
  numero: number;
  estado: EstadoOrden;
  patente: string;
  vehiculo_label: string;
  problema: string | null;
  tareas: Tarea[];
  items: ItemMecanico[];
  servicios: ServicioOrdenMecanico[];
}

/** Tareas abiertas agrupadas por vehículo. Mecánico: sólo las suyas. Admin: todas. Sin precios. */
export async function listTareasPanel(s: TallerSession): Promise<GrupoTareas[]> {
  let q = db()
    .from("taller_tareas")
    .select(`${TAREA_COLS}, orden:taller_ordenes(id, numero, estado, problema, vehiculo:taller_vehiculos(patente, marca, modelo, anio))`)
    .order("created_at")
    .limit(500);
  if (s.rol !== "admin") {
    if (!s.userId) return [];
    q = q.eq("mecanico_id", s.userId);
  }
  const { data, error } = await q;
  if (error) fail("No se pudieron leer las tareas", error);

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const grupos = new Map<string, GrupoTareas>();
  for (const r of (data ?? []) as unknown as Row[]) {
    const o = one<Row>(r.orden);
    if (!o || o.estado === "entregada") continue;
    const tarea = mapTarea(r);
    // Las realizadas sólo se muestran si se cerraron hoy (para poder deshacer).
    if (tarea.estado === "realizada" && (!tarea.realizada_at || new Date(tarea.realizada_at) < hoy)) continue;
    const v = one<{ patente: string; marca: string | null; modelo: string | null; anio: number | null }>(o.vehiculo);
    const key = o.id as string;
    if (!grupos.has(key)) {
      grupos.set(key, {
        orden_id: key,
        numero: Number(o.numero),
        estado: o.estado as EstadoOrden,
        patente: v?.patente ?? "",
        vehiculo_label: etiquetaVehiculo(v),
        problema: (o.problema as string) ?? null,
        tareas: [],
        items: [],
        servicios: [],
      });
    }
    grupos.get(key)!.tareas.push(tarea);
  }

  const lista = [...grupos.values()];
  const ids = lista.map((g) => g.orden_id);
  const [items, servicios] = await Promise.all([itemsSinPrecio(ids), serviciosOrdenSinPrecio(ids)]);
  for (const g of lista) {
    g.items = items.filter((i) => i.orden_id === g.orden_id).map(toItemMecanico);
    g.servicios = servicios.filter((i) => i.orden_id === g.orden_id).map(toServicioMecanico);
  }
  return asegurarSinPrecios(lista);
}

/* ---------- Catálogo de servicios ---------- */

export async function listServiciosAdmin(): Promise<ServicioAdmin[]> {
  const { data, error } = await db()
    .from("taller_servicios")
    .select("id, nombre, categoria, precio, activo, created_at")
    .order("activo", { ascending: false })
    .order("categoria", { nullsFirst: false })
    .order("nombre");
  if (error) fail("No se pudo leer el catálogo de servicios", error);
  return ((data ?? []) as Row[]).map((r) => ({ ...(r as unknown as ServicioAdmin), precio: Number(r.precio) }));
}

/** Servicios activos sin precio (selector del mecánico). */
export async function listServiciosActivosSinPrecio(): Promise<Servicio[]> {
  const { data, error } = await db()
    .from("taller_servicios_sin_precio")
    .select("id, nombre, categoria, activo")
    .eq("activo", true)
    .order("categoria", { nullsFirst: false })
    .order("nombre");
  if (error) fail("No se pudo leer el catálogo de servicios", error);
  return ordenarComoCotizaciones((data ?? []) as Servicio[]); // mismo orden que Cotizaciones
}

/** Productos activos y con stock, sólo nombre y unidad (selector del mecánico). */
export async function listProductosSelector(): Promise<ProductoSelector[]> {
  const { data, error } = await db()
    .from("taller_productos_sin_precio")
    .select("id, nombre, unidad")
    .eq("activo", true)
    .gt("stock", 0)
    .order("nombre");
  if (error) fail("No se pudo leer el inventario", error);
  return (data ?? []) as ProductoSelector[];
}

/* ---------- Inventario ---------- */

export async function listProductosAdmin(): Promise<ProductoAdmin[]> {
  const { data, error } = await db()
    .from("taller_productos")
    .select("id, nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta, activo")
    .order("nombre");
  if (error) fail("No se pudo leer el inventario", error);
  return ((data ?? []) as Row[]).map((p) => ({
    ...(p as unknown as ProductoAdmin),
    stock: Number(p.stock),
    stock_minimo: Number(p.stock_minimo),
    precio_costo: Number(p.precio_costo),
    precio_venta: Number(p.precio_venta),
  }));
}

/** Productos bajo mínimo (sin precios: sirve para cualquier rol). */
export async function listStockBajo(): Promise<Producto[]> {
  const { data, error } = await db()
    .from("taller_productos_sin_precio")
    .select("id, nombre, categoria, unidad, stock, stock_minimo, activo")
    .eq("activo", true)
    .order("nombre");
  if (error) fail("No se pudo leer el stock", error);
  return ((data ?? []) as Row[])
    .map((p) => ({ ...(p as unknown as Producto), stock: Number(p.stock), stock_minimo: Number(p.stock_minimo) }))
    .filter(bajoStock);
}

export async function listMovimientos(limit = 40): Promise<MovimientoStock[]> {
  const { data, error } = await db()
    .from("taller_stock_movimientos")
    .select("id, producto_id, tipo, cantidad, costo_unitario, proveedor, nota, orden_id, created_by_nombre, created_at, producto:taller_productos(nombre)")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) fail("No se pudieron leer los movimientos", error);
  return ((data ?? []) as Row[]).map((m) => ({
    ...(m as unknown as MovimientoStock),
    cantidad: Number(m.cantidad),
    costo_unitario: m.costo_unitario == null ? null : Number(m.costo_unitario),
    producto_nombre: one<{ nombre: string }>(m.producto)?.nombre ?? "",
  }));
}

/* ---------- Usuarios ---------- */

export async function listUsuarios(): Promise<TallerUsuario[]> {
  const { data, error } = await db()
    .from("taller_usuarios")
    .select("id, nombre, usuario, rol, telefono, activo, created_at")
    .order("activo", { ascending: false })
    .order("nombre");
  if (error) fail("No se pudieron leer los usuarios", error);
  return (data ?? []) as TallerUsuario[];
}

export async function listMecanicosActivos(): Promise<{ id: string; nombre: string }[]> {
  const { data, error } = await db()
    .from("taller_usuarios")
    .select("id, nombre")
    .eq("activo", true)
    .eq("rol", "mecanico")
    .order("nombre");
  if (error) fail("No se pudieron leer los mecánicos", error);
  return (data ?? []) as { id: string; nombre: string }[];
}

/* ---------- Vehículos ---------- */

export interface VehiculoConCliente extends Vehiculo {
  cliente: ClienteResumen | null;
  ordenes_count: number;
}

export async function buscarVehiculos(q: string): Promise<VehiculoConCliente[]> {
  const term = sanitizarBusqueda(q);
  const cols = `${VEHICULO_COLS}, cliente:clientes(${CLIENTE_COLS}), ordenes:taller_ordenes(count)`;
  let query = db().from("taller_vehiculos").select(cols).order("updated_at", { ascending: false }).limit(60);

  if (term) {
    const patente = term.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const { data: clientes, error } = await db()
      .from("clientes")
      .select("id")
      .or(["nombre", "apellido", "telefono", "rut"].map((c) => `${c}.ilike.%${term}%`).join(","))
      .limit(100);
    if (error) fail("No se pudo buscar clientes", error);
    const conds = [`marca.ilike.%${term}%`, `modelo.ilike.%${term}%`];
    if (patente) conds.push(`patente.ilike.%${patente}%`);
    const ids = (clientes ?? []).map((c) => c.id as string);
    if (ids.length) conds.push(`cliente_id.in.(${ids.join(",")})`);
    query = query.or(conds.join(","));
  }

  const { data, error } = await query;
  if (error) fail("No se pudieron leer los vehículos", error);
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    ...(r as unknown as Vehiculo),
    cliente: one<ClienteResumen>(r.cliente),
    ordenes_count: Number(one<{ count: number }>(r.ordenes)?.count ?? 0),
  }));
}

export async function getVehiculoPorPatente(patente: string): Promise<VehiculoConCliente | null> {
  const { data, error } = await db()
    .from("taller_vehiculos")
    .select(`${VEHICULO_COLS}, cliente:clientes(${CLIENTE_COLS})`)
    .eq("patente", patente)
    .maybeSingle();
  if (error) fail("No se pudo buscar el vehículo", error);
  if (!data) return null;
  const r = data as unknown as Row;
  return { ...(r as unknown as Vehiculo), cliente: one<ClienteResumen>(r.cliente), ordenes_count: 0 };
}

export interface HistorialVehiculo {
  vehiculo: Vehiculo;
  cliente: ClienteResumen | null;
  ordenes: OrdenResumen[];
  otrosVehiculos: { vehiculo: Vehiculo; ordenes: OrdenResumen[] }[];
}

/** Historial por vehículo y por cliente (otros vehículos del mismo dueño). Sólo admin. */
export async function getHistorialVehiculo(id: string): Promise<HistorialVehiculo | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data: v, error } = await db()
    .from("taller_vehiculos")
    .select(`${VEHICULO_COLS}, cliente:clientes(${CLIENTE_COLS})`)
    .eq("id", id)
    .maybeSingle();
  if (error) fail("No se pudo leer el vehículo", error);
  if (!v) return null;
  const vr = v as unknown as Row;
  const vehiculo = vr as unknown as Vehiculo;
  const cliente = one<ClienteResumen>(vr.cliente);

  const otros: Vehiculo[] = [];
  if (vehiculo.cliente_id) {
    const { data, error: e2 } = await db()
      .from("taller_vehiculos")
      .select(VEHICULO_COLS)
      .eq("cliente_id", vehiculo.cliente_id)
      .neq("id", id);
    if (e2) fail("No se pudieron leer los vehículos del cliente", e2);
    otros.push(...((data ?? []) as Vehiculo[]));
  }

  const ids = [id, ...otros.map((o) => o.id)];
  const { data: ords, error: e3 } = await db()
    .from("taller_ordenes")
    .select(`${RESUMEN_COLS}, vehiculo_id`)
    .in("vehiculo_id", ids)
    .order("created_at", { ascending: false });
  if (e3) fail("No se pudo leer el historial", e3);
  const rows = (ords ?? []) as unknown as Row[];
  const porVehiculo = (vid: string) => rows.filter((r) => r.vehiculo_id === vid).map(mapResumen);

  return {
    vehiculo,
    cliente,
    ordenes: porVehiculo(id),
    otrosVehiculos: otros.map((o) => ({ vehiculo: o, ordenes: porVehiculo(o.id) })),
  };
}

export async function buscarClientes(q: string): Promise<ClienteResumen[]> {
  const term = sanitizarBusqueda(q);
  if (term.length < 2) return [];
  const { data, error } = await db()
    .from("clientes")
    .select(CLIENTE_COLS)
    .or(["nombre", "apellido", "email", "telefono", "rut"].map((c) => `${c}.ilike.%${term}%`).join(","))
    .limit(8);
  if (error) return [];
  return (data ?? []) as ClienteResumen[];
}

/* ---------- Fotos ---------- */

export const BUCKET_FOTOS = "taller-fotos";

export async function urlFirmadaFoto(s: TallerSession, fotoId: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/.test(fotoId)) return null;
  const { data, error } = await db().from("taller_fotos").select("orden_id, storage_path").eq("id", fotoId).maybeSingle();
  if (error || !data) return null;
  if (!(await puedeVerOrden(s, data.orden_id as string))) return null;
  const signed = await db().storage.from(BUCKET_FOTOS).createSignedUrl(data.storage_path as string, 120);
  return signed.data?.signedUrl ?? null;
}
