// Tests de la extensión de sesión (roles) y del hash de contraseñas. Correr con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.AUTH_SECRET = "test-secret";
process.env.CRM_USER = "admin";
process.env.CRM_PASSWORD = "clave";

const auth = await import("../../src/lib/auth.ts");
const { hashPassword, verifyPassword } = await import("../../src/lib/taller/password.ts");

test("el token de admin existente sigue siendo válido y se lee como admin", async () => {
  const token = await auth.createSessionToken();
  assert.equal(await auth.isValidSession(token), true);
  assert.deepEqual(await auth.parseSession(token), { rol: "admin", userId: null });
});

test("token de usuario de taller: ida y vuelta", async () => {
  const token = await auth.createUserSessionToken("8b1c2d3e-0000-4000-8000-000000000001", "mecanico");
  assert.deepEqual(await auth.parseSession(token), {
    rol: "mecanico",
    userId: "8b1c2d3e-0000-4000-8000-000000000001",
  });
  // No se puede usar como token de admin legacy.
  assert.equal(await auth.isValidSession(token), false);
});

test("token adulterado (rol cambiado a admin) se rechaza", async () => {
  const token = await auth.createUserSessionToken("8b1c2d3e-0000-4000-8000-000000000001", "mecanico");
  const tampered = token.replace(".mecanico.", ".admin.");
  assert.equal(await auth.parseSession(tampered), null);
  assert.equal(await auth.parseSession("u.x.admin.deadbeef"), null);
  assert.equal(await auth.parseSession(""), null);
  assert.equal(await auth.parseSession(undefined), null);
});

test("hash y verificación de contraseña (scrypt)", async () => {
  const hash = await hashPassword("clave-de-test");
  assert.match(hash, /^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
  assert.equal(await verifyPassword("clave-de-test", hash), true);
  assert.equal(await verifyPassword("otra", hash), false);
  assert.equal(await verifyPassword("clave-de-test", "basura"), false);
});

