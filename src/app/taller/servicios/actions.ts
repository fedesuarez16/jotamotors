"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseServer } from "@/lib/supabase";
import { checkSession } from "@/lib/taller/session";
import { validarServicio } from "@/lib/taller/logic";
import { mensajeError } from "@/lib/taller/errores";
import type { ServicioInput } from "@/lib/taller/types";

export type ActionResult = { ok: true } | { ok: false; error: string };

const UUID_RE = /^[0-9a-f-]{36}$/;

function refrescar() {
  revalidatePath("/taller", "layout");
}

export async function crearServicioAction(input: ServicioInput): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  const v = validarServicio(input);
  if (!v.ok) return v;
  const { error } = await getSupabaseServer().from("taller_servicios").insert(v.value);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar();
  return { ok: true };
}

/** Cambiar el precio no toca las órdenes existentes: sus líneas guardan el precio de cuando se cargaron. */
export async function actualizarServicioAction(id: string, input: ServicioInput): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  if (!UUID_RE.test(id)) return { ok: false, error: "Servicio inválido" };
  const v = validarServicio(input);
  if (!v.ok) return v;
  const { error } = await getSupabaseServer()
    .from("taller_servicios")
    .update({ ...v.value, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar();
  return { ok: true };
}

export async function setServicioActivoAction(id: string, activo: boolean): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  if (!UUID_RE.test(id)) return { ok: false, error: "Servicio inválido" };
  const { error } = await getSupabaseServer().from("taller_servicios").update({ activo, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, error: mensajeError(error) };
  refrescar();
  return { ok: true };
}
