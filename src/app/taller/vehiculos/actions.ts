"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseServer } from "@/lib/supabase";
import { checkSession } from "@/lib/taller/session";
import { clean } from "@/lib/taller/logic";
import { mensajeError } from "@/lib/taller/errores";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function actualizarVehiculoAction(
  id: string,
  input: { marca?: string; modelo?: string; anio?: string; kilometraje?: string }
): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  const anio = input.anio ? Number(input.anio) : null;
  const km = input.kilometraje ? Number(String(input.kilometraje).replace(/\D/g, "")) : null;
  if (anio !== null && (!Number.isInteger(anio) || anio < 1900 || anio > 2100)) return { ok: false, error: "Año inválido" };
  if (km !== null && (!Number.isFinite(km) || km < 0)) return { ok: false, error: "Kilometraje inválido" };
  const { error } = await getSupabaseServer()
    .from("taller_vehiculos")
    .update({ marca: clean(input.marca), modelo: clean(input.modelo), anio, kilometraje: km, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, error: mensajeError(error) };
  revalidatePath(`/taller/vehiculos/${id}`);
  revalidatePath("/taller/vehiculos");
  return { ok: true };
}
