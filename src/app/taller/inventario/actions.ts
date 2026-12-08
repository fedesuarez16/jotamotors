"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseServer } from "@/lib/supabase";
import { checkSession } from "@/lib/taller/session";
import { clean, parseCantidad, validarProducto } from "@/lib/taller/logic";
import { mensajeError } from "@/lib/taller/errores";
import type { ProductoInput } from "@/lib/taller/types";

export type ActionResult = { ok: true } | { ok: false; error: string };

const UUID_RE = /^[0-9a-f-]{36}$/;

function refrescar() {
  revalidatePath("/taller", "layout");
}

/** Alta de producto. El stock inicial entra como movimiento de "entrada". */
export async function crearProductoAction(input: ProductoInput & { stock_inicial?: string }): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  const v = validarProducto(input);
  if (!v.ok) return v;
  const inicial = input.stock_inicial ? parseCantidad(input.stock_inicial) : null;
  if (input.stock_inicial && !inicial) return { ok: false, error: "Stock inicial inválido" };

  const db = getSupabaseServer();
  const { data, error } = await db.from("taller_productos").insert({ ...v.value, stock: 0 }).select("id").single();
  if (error) return { ok: false, error: mensajeError(error) };
  if (inicial) {
    const r = await db.rpc("taller_registrar_entrada", {
      p_producto_id: data.id,
      p_cantidad: inicial,
      p_costo_unitario: v.value.precio_costo,
      p_proveedor: null,
      p_nota: "Stock inicial",
      p_usuario: s.session.nombre,
    });
    if (r.error) return { ok: false, error: mensajeError(r.error) };
  }
  refrescar();
  return { ok: true };
}

export async function actualizarProductoAction(id: string, input: ProductoInput): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  if (!UUID_RE.test(id)) return { ok: false, error: "Producto inválido" };
  const v = validarProducto(input);
  if (!v.ok) return v;
  const { error } = await getSupabaseServer()
    .from("taller_productos")
    .update({ ...v.value, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar();
  return { ok: true };
}

export async function setProductoActivoAction(id: string, activo: boolean): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  const { error } = await getSupabaseServer().from("taller_productos").update({ activo, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar();
  return { ok: true };
}

/** Registro de compra / entrada de stock (atómico vía RPC). */
export async function registrarEntradaAction(
  productoId: string,
  input: { cantidad: string; costo_unitario?: string; proveedor?: string; nota?: string }
): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  if (!UUID_RE.test(productoId)) return { ok: false, error: "Producto inválido" };
  const cantidad = parseCantidad(input.cantidad);
  if (!cantidad) return { ok: false, error: "Cantidad inválida" };
  const costo = input.costo_unitario ? Number(String(input.costo_unitario).replace(/\D/g, "")) : 0;
  const { error } = await getSupabaseServer().rpc("taller_registrar_entrada", {
    p_producto_id: productoId,
    p_cantidad: cantidad,
    p_costo_unitario: Number.isFinite(costo) ? costo : 0,
    p_proveedor: clean(input.proveedor),
    p_nota: clean(input.nota),
    p_usuario: s.session.nombre,
  });
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar();
  return { ok: true };
}
