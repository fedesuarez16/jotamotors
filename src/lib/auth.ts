// Sesión simple de un solo usuario: la cookie guarda un HMAC del usuario
// firmado con AUTH_SECRET. Usa Web Crypto para correr en middleware (edge) y en Node.

export const SESSION_COOKIE = "jm_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 días

const encoder = new TextEncoder();

async function hmac(value: string): Promise<string> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET no está configurado");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function createSessionToken(): Promise<string> {
  return hmac(`session:${process.env.CRM_USER ?? ""}`);
}

export async function isValidSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  return safeEqual(token, await createSessionToken());
}

/* ---------- Roles (módulo Taller) ----------
 * El token de arriba (usuario por env) se mantiene tal cual y equivale al rol admin.
 * Los usuarios de la tabla taller_usuarios usan otro formato: `u.<id>.<rol>.<hmac>`,
 * firmado con el mismo AUTH_SECRET. El rol del token sólo decide el ruteo en el
 * middleware; el server lo revalida contra la DB en cada request (lib/taller/session).
 */

export type SessionRol = "admin" | "mecanico";

export interface SessionPayload {
  rol: SessionRol;
  /** null = admin por env. */
  userId: string | null;
}

const USER_TOKEN_RE = /^u\.([0-9a-f-]{36})\.(admin|mecanico)\.([0-9a-f]{64})$/;

export async function createUserSessionToken(userId: string, rol: SessionRol): Promise<string> {
  const body = `u.${userId}.${rol}`;
  return `${body}.${await hmac(`session:${body}`)}`;
}

// SOLO DESARROLLO LOCAL: sin sesión válida se entra como admin (next dev).
// En Vercel NODE_ENV es "production", así que esto nunca aplica en prod.
const DEV_ADMIN: SessionPayload | null =
  process.env.NODE_ENV === "development" ? { rol: "admin", userId: null } : null;

export async function parseSession(token: string | undefined): Promise<SessionPayload | null> {
  return (await parseSessionStrict(token)) ?? DEV_ADMIN;
}

async function parseSessionStrict(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  if (token.startsWith("u.")) {
    const m = USER_TOKEN_RE.exec(token);
    if (!m) return null;
    const [, userId, rol, sig] = m;
    const expected = await hmac(`session:u.${userId}.${rol}`);
    return safeEqual(sig, expected) ? { rol: rol as SessionRol, userId } : null;
  }
  return (await isValidSession(token)) ? { rol: "admin", userId: null } : null;
}

export async function checkCredentials(user: string, password: string): Promise<boolean> {
  const expectedUser = process.env.CRM_USER;
  const expectedPassword = process.env.CRM_PASSWORD;
  if (!expectedUser || !expectedPassword) return false;
  // Comparar HMACs evita filtrar longitud/contenido por timing.
  const [u1, u2, p1, p2] = await Promise.all([
    hmac(user),
    hmac(expectedUser),
    hmac(password),
    hmac(expectedPassword),
  ]);
  return safeEqual(u1, u2) && safeEqual(p1, p2);
}
