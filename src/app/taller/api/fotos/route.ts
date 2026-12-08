import { revalidatePath } from "next/cache";
import { getSupabaseServer } from "@/lib/supabase";
import { checkSession } from "@/lib/taller/session";
import { BUCKET_FOTOS, puedeVerOrden } from "@/lib/taller/repo";
import { clean, puedeOperarTarea } from "@/lib/taller/logic";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f-]{36}$/;
const MAX_BYTES = 5 * 1024 * 1024;
const TIPOS = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Sube una foto (ya comprimida en el browser) al bucket privado y la registra.
 * Form-data: file, orden_id, etapa (recepcion|trabajo), tarea_id?, comentario?
 */
export async function POST(req: Request) {
  const s = await checkSession();
  if (!s.ok) return json({ ok: false, error: s.error }, 401);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ ok: false, error: "Formulario inválido" }, 400);
  }
  const file = form.get("file");
  const ordenId = String(form.get("orden_id") ?? "");
  const etapa = String(form.get("etapa") ?? "trabajo");
  const tareaId = clean(form.get("tarea_id"));
  const comentario = clean(form.get("comentario"))?.slice(0, 500) ?? null;

  if (!(file instanceof File) || file.size === 0) return json({ ok: false, error: "Falta la foto" }, 400);
  if (file.size > MAX_BYTES) return json({ ok: false, error: "La foto supera 5 MB" }, 413);
  const ext = TIPOS.get(file.type);
  if (!ext) return json({ ok: false, error: "Formato no soportado (JPG, PNG o WEBP)" }, 415);
  if (!UUID_RE.test(ordenId)) return json({ ok: false, error: "Orden inválida" }, 400);
  if (etapa !== "recepcion" && etapa !== "trabajo") return json({ ok: false, error: "Etapa inválida" }, 400);
  if (!(await puedeVerOrden(s.session, ordenId))) return json({ ok: false, error: "Sin acceso a esta orden" }, 403);

  const supabase = getSupabaseServer();
  if (tareaId) {
    if (!UUID_RE.test(tareaId)) return json({ ok: false, error: "Tarea inválida" }, 400);
    const { data: tarea } = await supabase.from("taller_tareas").select("orden_id, mecanico_id").eq("id", tareaId).maybeSingle();
    if (!tarea || tarea.orden_id !== ordenId || !puedeOperarTarea(s.session, { mecanico_id: tarea.mecanico_id as string | null }))
      return json({ ok: false, error: "Esta tarea no está asignada a vos" }, 403);
  }

  const path = `${ordenId}/${etapa}/${crypto.randomUUID()}.${ext}`;
  const upload = await supabase.storage
    .from(BUCKET_FOTOS)
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (upload.error) return json({ ok: false, error: `No se pudo subir: ${upload.error.message}` }, 500);

  const { data, error } = await supabase
    .from("taller_fotos")
    .insert({
      orden_id: ordenId,
      tarea_id: tareaId,
      etapa,
      storage_path: path,
      comentario,
      created_by: s.session.userId,
      created_by_nombre: s.session.nombre,
    })
    .select("id")
    .single();
  if (error) {
    await supabase.storage.from(BUCKET_FOTOS).remove([path]);
    return json({ ok: false, error: error.message }, 500);
  }

  revalidatePath(`/taller/ordenes/${ordenId}`);
  revalidatePath("/taller/mecanico");
  return json({ ok: true, id: data.id });
}
