import { getTallerSession } from "@/lib/taller/session";
import { urlFirmadaFoto } from "@/lib/taller/repo";

export const dynamic = "force-dynamic";

/** Redirige a una URL firmada de corta vida, sólo si la sesión puede ver la orden de la foto. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getTallerSession();
  if (!s) return new Response("No autorizado", { status: 401 });
  const { id } = await params;
  const url = await urlFirmadaFoto(s, id);
  if (!url) return new Response("Foto no encontrada", { status: 404 });
  return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, max-age=60" } });
}
