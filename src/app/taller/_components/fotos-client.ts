// Compresión de fotos en el browser (canvas, sin librerías) y subida al route handler.

const MAX_LADO = 1600;
const CALIDAD = 0.72;

/** Redimensiona a máx. 1600px de lado y re-codifica a JPEG. Si no puede decodificar, devuelve el original. */
export async function comprimirImagen(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const escala = Math.min(1, MAX_LADO / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * escala);
    const h = Math.round(bitmap.height * escala);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", CALIDAD));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export interface SubirFotoParams {
  file: File;
  ordenId: string;
  etapa: "recepcion" | "trabajo";
  tareaId?: string | null;
  comentario?: string | null;
}

export async function subirFoto(p: SubirFotoParams): Promise<{ ok: true } | { ok: false; error: string }> {
  const blob = await comprimirImagen(p.file);
  const tipo = blob.type || p.file.type || "image/jpeg";
  const ext = tipo === "image/png" ? "png" : tipo === "image/webp" ? "webp" : "jpg";
  const form = new FormData();
  form.set("file", new File([blob], `foto.${ext}`, { type: tipo }));
  form.set("orden_id", p.ordenId);
  form.set("etapa", p.etapa);
  if (p.tareaId) form.set("tarea_id", p.tareaId);
  if (p.comentario) form.set("comentario", p.comentario);
  try {
    const res = await fetch("/taller/api/fotos", { method: "POST", body: form });
    const json = (await res.json().catch(() => null)) as { ok: boolean; error?: string } | null;
    if (!res.ok || !json?.ok) return { ok: false, error: json?.error ?? `Error ${res.status}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Sin conexión" };
  }
}
