// Hash de contraseñas de taller_usuarios con scrypt (node:crypto, sin dependencias).
// Formato: scrypt$<salt hex>$<hash hex>. Sólo server (Node runtime).
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const KEYLEN = 64;

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEYLEN, (err, key) => (err ? reject(err) : resolve(key)))
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, saltHex, hashHex] = String(stored).split("$");
  if (algo !== "scrypt" || !saltHex || !hashHex || hashHex.length !== KEYLEN * 2) return false;
  const key = await scryptAsync(password, Buffer.from(saltHex, "hex"));
  return timingSafeEqual(key, Buffer.from(hashHex, "hex"));
}
