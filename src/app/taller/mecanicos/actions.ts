"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseServer } from "@/lib/supabase";
import { checkSession } from "@/lib/taller/session";
import { hashPassword } from "@/lib/taller/password";
import { validarUsuario } from "@/lib/taller/logic";
import { mensajeError } from "@/lib/taller/errores";
import type { UsuarioInput } from "@/lib/taller/types";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function crearUsuarioAction(input: UsuarioInput): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  const v = validarUsuario(input);
  if (!v.ok) return v;
  const { password, ...resto } = v.value;
  const { error } = await getSupabaseServer()
    .from("taller_usuarios")
    .insert({ ...resto, password_hash: await hashPassword(password) });
  if (error) return { ok: false, error: mensajeError(error) };
  revalidatePath("/taller/mecanicos");
  return { ok: true };
}

/** Baja / alta: un usuario inactivo no puede loguearse y pierde la sesión en el próximo request. */
export async function setUsuarioActivoAction(id: string, activo: boolean): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  if (id === s.session.userId) return { ok: false, error: "No podés darte de baja a vos mismo" };
  const { error } = await getSupabaseServer()
    .from("taller_usuarios")
    .update({ activo, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, error: mensajeError(error) };
  revalidatePath("/taller", "layout");
  return { ok: true };
}

export async function resetPasswordAction(id: string, password: string): Promise<ActionResult> {
  const s = await checkSession({ admin: true });
  if (!s.ok) return s;
  if (!password || password.length < 6) return { ok: false, error: "La contraseña debe tener al menos 6 caracteres" };
  const { error } = await getSupabaseServer()
    .from("taller_usuarios")
    .update({ password_hash: await hashPassword(password), updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, error: mensajeError(error) };
  return { ok: true };
}
