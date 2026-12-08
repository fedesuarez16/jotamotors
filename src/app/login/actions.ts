"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  checkCredentials,
  createSessionToken,
  createUserSessionToken,
} from "@/lib/auth";
import { loginTallerUsuario } from "@/lib/taller/session";

export interface LoginState {
  error?: string;
}

function safeRedirectTarget(from: FormDataEntryValue | null): string {
  const value = typeof from === "string" ? from : "";
  // Solo rutas internas, nunca "//host" ni URLs absolutas.
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const user = String(formData.get("user") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  // 1) Usuario por env (admin original): mismo comportamiento y mismo token que antes.
  let token: string;
  let destino = safeRedirectTarget(formData.get("from"));
  if (await checkCredentials(user, password)) {
    token = await createSessionToken();
  } else {
    // 2) Módulo Taller: usuarios de la tabla taller_usuarios (mecánicos / admins extra).
    const tallerUser = await loginTallerUsuario(user, password);
    if (!tallerUser) return { error: "Usuario o contraseña incorrectos" };
    token = await createUserSessionToken(tallerUser.id, tallerUser.rol);
    if (tallerUser.rol === "mecanico") destino = "/taller/mecanico";
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });

  redirect(destino);
}

export async function logoutAction() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}
