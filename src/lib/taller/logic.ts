// Lógica pura del módulo Taller (sin I/O). La usan server actions, páginas y tests.
// Sólo `import type`: así Node puede correr los tests sin bundler.
import type {
  CategoriaProducto,
  Dano,
  EstadoOrden,
  EstadoTarea,
  IngresoInput,
  IngresoValido,
  ItemMecanico,
  ProductoInput,
  ProductoValido,
  Resultado,
  Rol,
  OrdenAdmin,
  OrdenMecanico,
  ServicioInput,
  ServicioOrdenMecanico,
  ServicioValido,
  TallerSession,
  Testigo,
  TipoDano,
  TotalesOrden,
  UsuarioInput,
  UsuarioValido,
  VistaDano,
} from "./types";

/* ---------- Catálogos y etiquetas ---------- */

export const ESTADOS_ORDEN: EstadoOrden[] = ["ingresada", "diagnostico", "reparacion", "terminada", "entregada"];

export const ESTADO_ORDEN_LABEL: Record<EstadoOrden, string> = {
  ingresada: "Ingresada",
  diagnostico: "En diagnóstico",
  reparacion: "En reparación",
  terminada: "Terminada",
  entregada: "Entregada",
};

export const ESTADOS_TAREA: EstadoTarea[] = ["pendiente", "en_curso", "realizada"];

export const ESTADO_TAREA_LABEL: Record<EstadoTarea, string> = {
  pendiente: "Pendiente",
  en_curso: "En curso",
  realizada: "Realizada",
};

export const TESTIGOS: { value: Testigo; label: string }[] = [
  { value: "check_engine", label: "Check engine" },
  { value: "aceite", label: "Aceite" },
  { value: "bateria", label: "Batería" },
  { value: "abs", label: "ABS" },
  { value: "airbag", label: "Airbag" },
  { value: "temperatura", label: "Temperatura" },
  { value: "frenos", label: "Frenos" },
  { value: "otro", label: "Otro" },
];

export const TIPOS_DANO: { value: TipoDano; label: string }[] = [
  { value: "rayon", label: "Rayón" },
  { value: "golpe", label: "Golpe" },
  { value: "cristal", label: "Cristal roto" },
  { value: "otro", label: "Otro" },
];

export const VISTAS_DANO: { value: VistaDano; label: string }[] = [
  { value: "superior", label: "Superior" },
  { value: "izquierda", label: "Lateral izq." },
  { value: "derecha", label: "Lateral der." },
];

export const CATEGORIAS: { value: CategoriaProducto; label: string }[] = [
  { value: "aceite", label: "Aceite" },
  { value: "filtro", label: "Filtro" },
  { value: "repuesto", label: "Repuesto" },
  { value: "insumo", label: "Insumo" },
];

export const COMBUSTIBLE_OPCIONES = [
  { value: 0, label: "Reserva" },
  { value: 25, label: "1/4" },
  { value: 50, label: "1/2" },
  { value: 75, label: "3/4" },
  { value: 100, label: "Lleno" },
];

const TESTIGO_SET = new Set<string>(TESTIGOS.map((t) => t.value));
const TIPO_DANO_SET = new Set<string>(TIPOS_DANO.map((t) => t.value));
const VISTA_SET = new Set<string>(VISTAS_DANO.map((v) => v.value));
const CATEGORIA_SET = new Set<string>(CATEGORIAS.map((c) => c.value));

/* ---------- Helpers ---------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function clean(value: unknown): string | null {
  const v = typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
  return v === "" ? null : v;
}

/** Entero >= 0 desde input de formulario ("58.200" → 58200). undefined = inválido, null = vacío. */
function enteroNoNegativo(value: unknown): number | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace(/[.\s]/g, ""));
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n);
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function numeroOrden(numero: number): string {
  return `OT-${String(numero).padStart(5, "0")}`;
}

export function parseEstadoOrden(value: unknown): EstadoOrden | null {
  return ESTADOS_ORDEN.includes(value as EstadoOrden) ? (value as EstadoOrden) : null;
}

export function parseEstadoTarea(value: unknown): EstadoTarea | null {
  return ESTADOS_TAREA.includes(value as EstadoTarea) ? (value as EstadoTarea) : null;
}

/** Patente chilena (u otras) en mayúsculas sin separadores. 4 a 8 caracteres alfanuméricos. */
export function normalizarPatente(value: unknown): string | null {
  const p = String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{4,8}$/.test(p) ? p : null;
}

/** Sanea un texto para usarlo en filtros `or/ilike` de PostgREST. */
export function sanitizarBusqueda(q: unknown): string {
  return String(q ?? "")
    .replace(/[,()*%"\\']/g, " ")
    .trim()
    .slice(0, 80);
}

/* ---------- Ingreso ---------- */

function normalizarDanos(raw: unknown): Dano[] {
  if (!Array.isArray(raw)) return [];
  const out: Dano[] = [];
  for (const d of raw.slice(0, 60)) {
    if (!d || typeof d !== "object") continue;
    const o = d as Record<string, unknown>;
    const x = Number(o.x);
    const y = Number(o.y);
    if (!VISTA_SET.has(String(o.vista)) || !TIPO_DANO_SET.has(String(o.tipo))) continue;
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    out.push({
      vista: o.vista as VistaDano,
      x: Math.round(clamp(x, 0, 100) * 10) / 10,
      y: Math.round(clamp(y, 0, 100) * 10) / 10,
      tipo: o.tipo as TipoDano,
      nota: (clean(o.nota) ?? "").slice(0, 200),
    });
  }
  return out;
}

const SERVICIO_ID_RE = /^[0-9a-f-]{36}$/i;

export function validarIngreso(input: IngresoInput): Resultado<IngresoValido> {
  const patente = normalizarPatente(input.patente);
  if (!patente) return { ok: false, error: "Patente inválida (4 a 8 letras/números)" };

  const tipo = input.tipo === "completo" ? "completo" : input.tipo === "rapido" ? "rapido" : null;
  if (!tipo) return { ok: false, error: "Elegí el tipo de ingreso" };

  const anio = enteroNoNegativo(input.vehiculo?.anio);
  if (anio === undefined || (anio !== null && (anio < 1900 || anio > 2100)))
    return { ok: false, error: "Año del vehículo inválido" };

  const kilometraje = enteroNoNegativo(input.kilometraje);
  if (kilometraje === undefined) return { ok: false, error: "Kilometraje inválido" };

  let combustible: number | null = null;
  if (input.combustible !== null && input.combustible !== undefined) {
    const c = Number(input.combustible);
    if (!Number.isFinite(c) || c < 0 || c > 100) return { ok: false, error: "Nivel de combustible inválido" };
    combustible = Math.round(c);
  }

  const cliente_id = clean(input.cliente_id);
  let cliente_nuevo: IngresoValido["cliente_nuevo"] = null;
  if (!cliente_id) {
    const n = input.cliente_nuevo;
    const nombre = clean(n?.nombre);
    if (!nombre) return { ok: false, error: "Elegí un cliente o cargá el nombre del cliente nuevo" };
    const email = clean(n?.email)?.toLowerCase() ?? null;
    if (email && !EMAIL_RE.test(email)) return { ok: false, error: "Email del cliente inválido" };
    cliente_nuevo = {
      nombre,
      apellido: clean(n?.apellido),
      telefono: clean(n?.telefono),
      email,
      rut: clean(n?.rut)?.toUpperCase() ?? null,
    };
  }

  const testigos = [...new Set((input.testigos ?? []).filter((t) => TESTIGO_SET.has(t)))] as Testigo[];
  const testigo_otro = testigos.includes("otro") ? clean(input.testigo_otro) : null;

  return {
    ok: true,
    value: {
      patente,
      vehiculo: {
        marca: clean(input.vehiculo?.marca),
        modelo: clean(input.vehiculo?.modelo),
        anio,
      },
      cliente_id,
      cliente_nuevo,
      tipo,
      kilometraje,
      combustible,
      testigos,
      testigo_otro,
      danos: tipo === "completo" ? normalizarDanos(input.danos) : [],
      problema: clean(input.problema),
      observaciones: tipo === "completo" ? clean(input.observaciones) : null,
      servicios: [...new Set((input.servicios ?? []).filter((id) => typeof id === "string" && SERVICIO_ID_RE.test(id)))],
    },
  };
}

/* ---------- Totales y stock ---------- */

export function subtotalItem(it: { cantidad: number; precio_unitario: number }): number {
  return Math.round(Number(it.cantidad) * Number(it.precio_unitario));
}

export function calcularTotalesOrden(
  items: { cantidad: number; precio_unitario: number }[],
  manoObra: number,
  servicios: { cantidad: number; precio_unitario: number }[] = []
): TotalesOrden {
  const repuestos = items.reduce((acc, it) => acc + subtotalItem(it), 0);
  const serviciosTotal = servicios.reduce((acc, it) => acc + subtotalItem(it), 0);
  const mano_obra = Math.round(Number(manoObra) || 0);
  return { repuestos, servicios: serviciosTotal, mano_obra, total: repuestos + serviciosTotal + mano_obra };
}

export function bajoStock(p: { stock: number; stock_minimo: number }): boolean {
  return Number(p.stock) <= Number(p.stock_minimo);
}

/* ---------- Vista de mecánico (sin precios) ---------- */

/** Construye el ítem visible para un mecánico eligiendo campos explícitos (nunca un spread). */
export function toItemMecanico(row: {
  id: string;
  producto_id: string;
  producto_nombre: string;
  unidad: string;
  cantidad: number | string;
  agregado_por?: string | null;
}): ItemMecanico {
  return {
    id: row.id,
    producto_id: row.producto_id,
    producto_nombre: row.producto_nombre,
    unidad: row.unidad,
    cantidad: Number(row.cantidad),
    agregado_por: row.agregado_por ?? null,
  };
}

/** Línea de servicio visible para un mecánico: campos explícitos, nunca un spread. */
export function toServicioMecanico(row: {
  id: string;
  servicio_id: string;
  servicio_nombre: string;
  cantidad: number | string;
  agregado_por?: string | null;
  realizado?: boolean | null;
}): ServicioOrdenMecanico {
  return {
    id: row.id,
    servicio_id: row.servicio_id,
    servicio_nombre: row.servicio_nombre,
    cantidad: Number(row.cantidad),
    agregado_por: row.agregado_por ?? null,
    realizado: row.realizado === true,
  };
}

/** Versión de una orden admin sin dinero (para el PDF sin valores y vistas de mecánico). */
export function aVistaMecanico(o: OrdenAdmin): OrdenMecanico {
  return asegurarSinPrecios({
    vista: "mecanico",
    id: o.id,
    numero: o.numero,
    estado: o.estado,
    tipo_ingreso: o.tipo_ingreso,
    problema: o.problema,
    diagnostico: o.diagnostico,
    kilometraje: o.kilometraje,
    created_by: o.created_by,
    created_by_nombre: o.created_by_nombre,
    mecanico_id: o.mecanico_id,
    mecanico_nombre: o.mecanico_nombre,
    created_at: o.created_at,
    entregada_at: o.entregada_at,
    vehiculo: o.vehiculo,
    cliente: o.cliente,
    ficha: o.ficha,
    tareas: o.tareas,
    fotos: o.fotos,
    items: o.items.map(toItemMecanico),
    servicios: o.servicios.map(toServicioMecanico),
  } satisfies OrdenMecanico);
}

const PLURALES: Record<string, string> = { unidad: "unidades", juego: "juegos", litro: "litros", kit: "kits", par: "pares" };

export function formatCantidad(cantidad: number, unidad: string): string {
  const n = Number(cantidad);
  const num = n.toLocaleString("es-CL", { maximumFractionDigits: 2 });
  const u = n !== 1 && PLURALES[unidad] ? PLURALES[unidad] : unidad;
  return `${num} ${u}`;
}

/** "Aceite 5W30 – 4 L" */
export function etiquetaItemMecanico(it: { producto_nombre: string; cantidad: number; unidad: string }): string {
  return `${it.producto_nombre} – ${formatCantidad(it.cantidad, it.unidad)}`;
}

const CLAVES_MONETARIAS = new Set([
  "precio",
  "precio_unitario",
  "precio_costo",
  "precio_venta",
  "costo_unitario",
  "mano_obra",
  "total",
  "totales",
  "subtotal",
  "repuestos_total",
  "servicios_total",
]);

/** Recorre el objeto buscando claves de dinero. Guardia de última línea antes de responder a un mecánico. */
export function contieneClavesMonetarias(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(contieneClavesMonetarias);
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (CLAVES_MONETARIAS.has(k)) return true;
      if (contieneClavesMonetarias(v)) return true;
    }
  }
  return false;
}

export function asegurarSinPrecios<T>(value: T): T {
  if (contieneClavesMonetarias(value)) throw new Error("Respuesta para mecánico con datos de precio: bloqueada");
  return value;
}

/* ---------- Permisos ---------- */

export function esAdmin(s: Pick<TallerSession, "rol">): boolean {
  return s.rol === "admin";
}

export function filtrarTareasDe<T extends { mecanico_id: string | null }>(tareas: T[], s: Pick<TallerSession, "rol" | "userId">): T[] {
  if (s.rol === "admin") return tareas;
  return tareas.filter((t) => t.mecanico_id !== null && t.mecanico_id === s.userId);
}

export function puedeOperarTarea(s: Pick<TallerSession, "rol" | "userId">, t: { mecanico_id: string | null }): boolean {
  return s.rol === "admin" || (t.mecanico_id !== null && t.mecanico_id === s.userId);
}

const MAX_NOMBRE_SERVICIO = 120;

/** Mecánico: sólo en órdenes donde es el mecánico asignado y mientras no estén entregadas. Admin: siempre. */
export function puedeCargarLineas(
  s: Pick<TallerSession, "rol" | "userId">,
  orden: { estado: string; mecanico_id: string | null }
): boolean {
  if (s.rol === "admin") return true;
  if (s.userId === null || orden.estado === "entregada") return false;
  return orden.mecanico_id !== null && orden.mecanico_id === s.userId;
}

/** Mecánico: ve una orden si es el mecánico asignado o si la creó él. Admin: todas. */
export function puedeVerOrdenComo(
  s: Pick<TallerSession, "rol" | "userId">,
  orden: { mecanico_id: string | null; created_by: string | null }
): boolean {
  if (s.rol === "admin") return true;
  if (s.userId === null) return false;
  return orden.mecanico_id === s.userId || orden.created_by === s.userId;
}

/**
 * Editar cantidad o quitar líneas (servicios y repuestos) de una orden.
 * Mecánico: el asignado, cualquier línea (la haya cargado quien sea), mientras no esté entregada. Admin: siempre.
 */
export function puedeEditarLineas(
  s: Pick<TallerSession, "rol" | "userId">,
  orden: { estado: string; mecanico_id: string | null }
): boolean {
  return puedeCargarLineas(s, orden);
}

/** Checkbox del mecánico: marcado = realizada, desmarcado = pendiente. */
export function estadoTareaDesdeCheck(checked: boolean): EstadoTarea {
  return checked ? "realizada" : "pendiente";
}

export function checkDesdeEstadoTarea(estado: EstadoTarea): boolean {
  return estado === "realizada";
}

export function progresoTareas(tareas: { estado: string }[]): { realizadas: number; total: number; pct: number } {
  const total = tareas.length;
  const realizadas = tareas.filter((t) => t.estado === "realizada").length;
  return { realizadas, total, pct: total ? Math.round((realizadas / total) * 100) : 0 };
}

/* ---------- Inventario ---------- */

export function validarProducto(input: ProductoInput): Resultado<ProductoValido> {
  const nombre = clean(input.nombre);
  if (!nombre) return { ok: false, error: "Falta el nombre del producto" };
  const categoria = clean(input.categoria);
  if (!categoria || !CATEGORIA_SET.has(categoria)) return { ok: false, error: "Categoría inválida" };

  const minimoRaw = clean(input.stock_minimo);
  const stock_minimo = minimoRaw === null ? 0 : Number(minimoRaw.replace(",", "."));
  if (!Number.isFinite(stock_minimo) || stock_minimo < 0) return { ok: false, error: "Stock mínimo inválido" };

  const precio_costo = enteroNoNegativo(input.precio_costo);
  const precio_venta = enteroNoNegativo(input.precio_venta);
  if (precio_costo === undefined) return { ok: false, error: "Precio de costo inválido" };
  if (precio_venta === undefined) return { ok: false, error: "Precio de venta inválido" };

  return {
    ok: true,
    value: {
      nombre,
      categoria: categoria as CategoriaProducto,
      unidad: clean(input.unidad) ?? "unidad",
      stock_minimo,
      precio_costo: precio_costo ?? 0,
      precio_venta: precio_venta ?? 0,
    },
  };
}

/* ---------- Catálogo de servicios ---------- */

export function validarServicio(input: ServicioInput): Resultado<ServicioValido> {
  const nombre = clean(input.nombre);
  if (!nombre) return { ok: false, error: "Falta el nombre del servicio" };
  if (nombre.length > MAX_NOMBRE_SERVICIO) return { ok: false, error: `El nombre es muy largo (máx. ${MAX_NOMBRE_SERVICIO} caracteres)` };
  const precio = enteroNoNegativo(input.precio);
  if (precio === undefined) return { ok: false, error: "Precio inválido" };
  if (precio === null) return { ok: false, error: "Falta el precio del servicio" };
  return { ok: true, value: { nombre, categoria: clean(input.categoria), precio } };
}

/** Cantidad positiva con hasta 2 decimales ("0,5" → 0.5). */
export function parseCantidad(value: unknown): number | null {
  const n = Number(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

/* ---------- Usuarios ---------- */

export function validarUsuario(input: UsuarioInput, { passwordOpcional = false } = {}): Resultado<UsuarioValido> {
  const nombre = clean(input.nombre);
  if (!nombre) return { ok: false, error: "Falta el nombre" };
  const usuario = clean(input.usuario)?.toLowerCase() ?? "";
  if (!/^[a-z0-9._-]{3,32}$/.test(usuario))
    return { ok: false, error: "Usuario inválido: 3 a 32 caracteres, sólo letras, números, punto, guion" };
  const password = input.password ?? "";
  if (!(passwordOpcional && password === "") && password.length < 6)
    return { ok: false, error: "La contraseña debe tener al menos 6 caracteres" };
  const rol = input.rol as Rol;
  if (rol !== "admin" && rol !== "mecanico") return { ok: false, error: "Rol inválido" };
  return { ok: true, value: { nombre, usuario, password, rol, telefono: clean(input.telefono) } };
}

/**
 * Estados a los que la sesión puede llevar la orden.
 * Admin: todos. Mecánico asignado: hasta "terminada" (nunca "entregada", que es del admin),
 * y sólo mientras la orden no esté entregada. Resto: ninguno.
 */
export function estadosPermitidos(
  s: Pick<TallerSession, "rol" | "userId">,
  orden: { estado: string; mecanico_id: string | null }
): EstadoOrden[] {
  if (s.rol === "admin") return [...ESTADOS_ORDEN];
  if (!puedeCargarLineas(s, orden)) return [];
  return ESTADOS_ORDEN.filter((e) => e !== "entregada");
}

/** Botón "Marcar terminada" del panel: sólo si la orden sigue en curso. El server valida el permiso. */
export function mostrarMarcarTerminada(estado: string): boolean {
  return estado === "ingresada" || estado === "diagnostico" || estado === "reparacion";
}
