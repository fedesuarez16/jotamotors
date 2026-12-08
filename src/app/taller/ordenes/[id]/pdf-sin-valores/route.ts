import { getTallerSession } from "@/lib/taller/session";
import { getOrden } from "@/lib/taller/repo";
import { buildOrdenPdfSinValores } from "@/lib/taller/pdf";
import { aVistaMecanico, asegurarSinPrecios, numeroOrden } from "@/lib/taller/logic";

export const dynamic = "force-dynamic";

/**
 * PDF de la orden SIN precios, totales ni mano de obra. Lo puede bajar el mecánico con permiso sobre la orden
 * (getOrden ya lo valida) y el admin. Un admin recibe la orden convertida a vista de mecánico.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getTallerSession();
  if (!s) return new Response("No autorizado", { status: 401 });
  const { id } = await params;
  try {
    const detalle = await getOrden(s, id);
    if (!detalle) return new Response("Orden no encontrada", { status: 404 });
    const orden = asegurarSinPrecios(detalle.vista === "admin" ? aVistaMecanico(detalle) : detalle);
    const pdf = await buildOrdenPdfSinValores(orden);
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${numeroOrden(orden.numero)}-sin-valores.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return new Response(err instanceof Error ? err.message : "Error", { status: 500 });
  }
}
