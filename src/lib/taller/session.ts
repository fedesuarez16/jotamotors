import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, parseSession } from "@/lib/auth";
import { getSupabaseServer } from "@/lib/supabase";
import { verifyPassword } from "./password";
import type { Rol, TallerSession } from "./types";

/**
 * Sesión del módulo Taller. El token dice quién es; el rol y si sigue activo se
 * leen de la DB en cada request: una baja o un cambio de rol corta el acceso ya.
 */
export const getTallerSession = cache(async (): Promise<TallerSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const payload = await parseSession(token);
  if (!payload) return null;
  if (payload.userId === null) return { rol: "admin", userId: null, nombre: "Administrador" };

  const { data, error } = await getSupabaseServer()
    .from("taller_usuarios")
    .select("id, nombre, rol, activo")
    .eq("id", payload.userId)
    .maybeSingle();
  if (error || !data || !data.activo) return null;
  return { rol: data.rol as Rol, userId: data.id as string, nombre: data.nombre as string };
});

/** Para páginas: sin sesión → login. */
export async function requirePageSession(): Promise<TallerSession> {
  const s = await getTallerSession();
  if (!s) redirect("/login");
  return s;
}

/** Para páginas sólo admin: el mecánico vuelve a su panel. */
export async function requirePageAdmin(): Promise<TallerSession> {
  const s = await requirePageSession();
  if (s.rol !== "admin") redirect("/taller/mecanico");
  return s;
}

export type SessionCheck = { ok: true; session: TallerSession } | { ok: false; error: string };

/** Para server actions / route handlers. */
export async function checkSession(opts: { admin?: boolean } = {}): Promise<SessionCheck> {
  const s = await getTallerSession();
  if (!s) return { ok: false, error: "Sesión vencida: volvé a ingresar" };
  if (opts.admin && s.rol !== "admin") return { ok: false, error: "Sólo un administrador puede hacer esto" };
  return { ok: true, session: s };
}

/** Login de usuarios de taller_usuarios (el admin por env se valida antes, en login/actions). */
export async function loginTallerUsuario(usuario: string, password: string): Promise<{ id: string; rol: Rol } | null> {
  const u = usuario.trim().toLowerCase();
  if (!u || !password) return null;
  try {
    const { data, error } = await getSupabaseServer()
      .from("taller_usuarios")
      .select("id, rol, activo, password_hash")
      .eq("usuario", u)
      .maybeSingle();
    if (error || !data || !data.activo) return null;
    if (!(await verifyPassword(password, data.password_hash as string))) return null;
    return { id: data.id as string, rol: data.rol as Rol };
  } catch {
    return null;
  }
}
