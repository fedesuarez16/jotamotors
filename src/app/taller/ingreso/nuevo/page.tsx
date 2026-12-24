import { listServiciosActivosSinPrecio } from "@/lib/taller/repo";
import { requirePageSession } from "@/lib/taller/session";
import { IngresoForm } from "./IngresoForm";

export const metadata = { title: "Nuevo ingreso — Taller" };

export default async function NuevoIngresoPage({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  await requirePageSession();
  const { tipo } = await searchParams;
  // Sin precios: el mecánico también usa esta pantalla.
  const servicios = await listServiciosActivosSinPrecio().catch(() => []);
  return (
    <div className="mx-auto max-w-4xl">
      <div className="page-header">
        <div>
          <h2 className="page-title">Ficha de ingreso</h2>
          <p className="page-subtitle">Al guardar se crea la orden de trabajo automáticamente.</p>
        </div>
      </div>
      <IngresoForm tipoInicial={tipo === "completo" ? "completo" : "rapido"} servicios={servicios} />
    </div>
  );
}
