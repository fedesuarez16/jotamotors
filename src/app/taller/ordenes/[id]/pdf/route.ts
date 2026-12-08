import { getTallerSession } from "@/lib/taller/session";
import { getOrden } from "@/lib/taller/repo";
import { buildOrdenPdf } from "@/lib/taller/pdf";
import { numeroOrden } from "@/lib/taller/logic";

export const dynamic = "force-dynamic";

/** PDF con valores para el cliente. Sólo admin (el middleware ya bloquea al mecánico; esto es la segunda barrera). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getTallerSession();
  if (!s) return new Response("No autorizado", { status: 401 });
  if (s.rol !== "admin") return new Response("Sólo administradores", { status: 403 });
  const { id } = await params;
  try {
    const orden = await getOrden(s, id);
    if (!orden || orden.vista !== "admin") return new Response("Orden no encontrada", { status: 404 });
    const pdf = await buildOrdenPdf(orden);
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${numeroOrden(orden.numero)}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return new Response(err instanceof Error ? err.message : "Error", { status: 500 });
  }
}
