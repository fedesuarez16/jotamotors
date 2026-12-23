import type { CotizacionInput, CotizacionItem } from "./types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ValidationResult =
  | { ok: true; value: CotizacionInput & { total: number } }
  | { ok: false; error: string };

function clean(value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  return v === "" ? null : v;
}

/** Normaliza y valida lo que llega del formulario. Montos en CLP enteros, sin IVA. */
export function validarCotizacion(input: CotizacionInput): ValidationResult {
  const cliente_nombre = clean(input.cliente_nombre);
  const cliente_email = clean(input.cliente_email)?.toLowerCase() ?? null;
  if (!cliente_nombre) return { ok: false, error: "Falta el nombre del cliente" };
  if (!cliente_email || !EMAIL_RE.test(cliente_email))
    return { ok: false, error: "Email del cliente inválido" };

  const items: CotizacionItem[] = [];
  for (const [i, it] of (input.items ?? []).entries()) {
    const descripcion = clean(it.descripcion);
    if (!descripcion) continue;
    const cantidad = Number(it.cantidad);
    const precio_unitario = Math.round(Number(it.precio_unitario));
    if (!Number.isFinite(cantidad) || cantidad <= 0)
      return { ok: false, error: `Cantidad inválida en el ítem ${i + 1}` };
    if (!Number.isFinite(precio_unitario) || precio_unitario < 0)
      return { ok: false, error: `Precio inválido en el ítem ${i + 1}` };
    items.push({ descripcion, cantidad, precio_unitario });
  }
  if (items.length === 0) return { ok: false, error: "Agregá al menos un ítem" };

  const validez_dias = Math.trunc(Number(input.validez_dias ?? 15));
  if (!Number.isFinite(validez_dias) || validez_dias < 1)
    return { ok: false, error: "Validez inválida" };

  return {
    ok: true,
    value: {
      cliente_id: input.cliente_id ?? null,
      cliente_nombre,
      cliente_email,
      cliente_telefono: clean(input.cliente_telefono),
      vehiculo: clean(input.vehiculo),
      patente: clean(input.patente)?.toUpperCase() ?? null,
      items,
      validez_dias,
      observaciones: clean(input.observaciones),
      con_iva: Boolean(input.con_iva),
      total: calcularTotal(items),
    },
  };
}

/**
 * Normaliza un borrador: no exige campos completos para poder retomarlo después.
 * Nombre y email son NOT NULL en la tabla, así que vacíos se guardan como "".
 */
export function normalizarBorrador(input: CotizacionInput): CotizacionInput & { total: number } {
  const items: CotizacionItem[] = [];
  for (const it of input.items ?? []) {
    const descripcion = clean(it.descripcion);
    const cantidad = Number(it.cantidad);
    const precio_unitario = Math.round(Number(it.precio_unitario));
    if (!descripcion && !precio_unitario) continue;
    items.push({
      descripcion: descripcion ?? "",
      cantidad: Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 1,
      precio_unitario: Number.isFinite(precio_unitario) && precio_unitario > 0 ? precio_unitario : 0,
    });
  }
  const validez_dias = Math.trunc(Number(input.validez_dias ?? 15));

  return {
    cliente_id: input.cliente_id ?? null,
    cliente_nombre: clean(input.cliente_nombre) ?? "",
    cliente_email: clean(input.cliente_email)?.toLowerCase() ?? "",
    cliente_telefono: clean(input.cliente_telefono),
    vehiculo: clean(input.vehiculo),
    patente: clean(input.patente)?.toUpperCase() ?? null,
    items,
    validez_dias: Number.isFinite(validez_dias) && validez_dias >= 1 ? validez_dias : 15,
    observaciones: clean(input.observaciones),
    con_iva: Boolean(input.con_iva),
    total: calcularTotal(items),
  };
}

export function subtotalItem(it: CotizacionItem): number {
  return Math.round(it.cantidad * it.precio_unitario);
}

export function calcularTotal(items: CotizacionItem[]): number {
  return items.reduce((acc, it) => acc + subtotalItem(it), 0);
}

/** IVA Chile. Los precios de la cotización se cargan netos; el IVA es opcional por cotización. */
export const IVA_TASA = 0.19;

export interface DesgloseIva {
  neto: number;
  iva: number;
  total: number;
}

/** A partir del total neto (columna `total` en la tabla) calcula IVA y total final. Sin IVA, total = neto. */
export function desgloseIva(neto: number, conIva: boolean): DesgloseIva {
  const iva = conIva ? Math.round(neto * IVA_TASA) : 0;
  return { neto, iva, total: neto + iva };
}

export function formatCLP(value: number): string {
  return `$${Math.round(value).toLocaleString("es-CL")}`;
}

const CAMPOS_BUSQUEDA = ["cliente_nombre", "cliente_email", "cliente_telefono", "vehiculo", "patente"] as const;

/**
 * Filtro `or` de PostgREST para buscar cotizaciones por cliente, email, teléfono,
 * vehículo, patente o número ("12", "COT-00012", "#12"). Devuelve null si no hay qué buscar.
 * Quita los caracteres reservados de la sintaxis `or` (`,()*%:"\`) para que la búsqueda
 * no pueda agregar condiciones propias.
 */
export function filtroBusquedaCotizaciones(q: string | null | undefined): string | null {
  const limpio = (q ?? "").replace(/[,()*%:"\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!limpio) return null;
  const filtros: string[] = CAMPOS_BUSQUEDA.map((c) => `${c}.ilike.*${limpio}*`);
  const num = /^(?:cot-?|#)?0*(\d{1,12})$/i.exec(limpio.replace(/\s/g, ""));
  if (num) filtros.push(`numero.eq.${num[1]}`);
  return filtros.join(",");
}

export function numeroCotizacion(numero: number): string {
  return `COT-${String(numero).padStart(5, "0")}`;
}

/** Quita un ítem del presupuesto. Si era el único, deja una fila vacía para seguir cargando. */
export function quitarItem<T extends { key: number }>(items: T[], key: number, crearVacio: () => T): T[] {
  const resto = items.filter((it) => it.key !== key);
  if (resto.length === items.length) return items;
  return resto.length > 0 ? resto : [crearVacio()];
}
