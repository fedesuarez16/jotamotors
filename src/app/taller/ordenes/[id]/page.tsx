import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageSession } from "@/lib/taller/session";
import {
  getOrden,
  listMecanicosActivos,
  listProductosAdmin,
  listProductosSelector,
  listServiciosActivosSinPrecio,
  listServiciosAdmin,
  etiquetaVehiculo,
} from "@/lib/taller/repo";
import { COMBUSTIBLE_OPCIONES, TESTIGOS, estadosPermitidos, numeroOrden, puedeCargarLineas } from "@/lib/taller/logic";
import { DamageDiagram } from "../../_components/DamageDiagram";
import { FotoGaleria } from "../../_components/FotoGaleria";
import { FotoUploader } from "../../_components/FotoUploader";
import { CargaMecanico } from "../../_components/CargaMecanico";
import { TareaMecanicoCard } from "../../_components/TareaMecanicoCard";
import { DatosOrdenForm, EstadoOrdenSelect, ItemsAdmin, MecanicoAsignadoSelect, ServiciosAdmin } from "../../_components/OrdenAdminControles";
import { ErrorBox, EstadoOrdenBadge, Patente, fechaHora } from "../../_components/ui";
import type { OrdenDetalle, ProductoSelector, Servicio } from "@/lib/taller/types";

export const dynamic = "force-dynamic";

function Bloque({ titulo, children, accion }: { titulo: string; children: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <section className="card">
      <div className="card-header">
        <h3 className="section-title">{titulo}</h3>
        {accion}
      </div>
      <div className="card-body">{children}</div>
    </section>
  );
}

export default async function OrdenPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nueva?: string }> }) {
  const s = await requirePageSession();
  const { id } = await params;
  const { nueva } = await searchParams;

  let orden: OrdenDetalle | null = null;
  try {
    orden = await getOrden(s, id);
  } catch (err) {
    return <ErrorBox titulo="No se pudo cargar la orden" mensaje={err instanceof Error ? err.message : "Error"} />;
  }
  if (!orden) notFound();

  const esAdmin = orden.vista === "admin";
  const [mecanicos, productos, catalogoAdmin] = esAdmin
    ? await Promise.all([listMecanicosActivos(), listProductosAdmin(), listServiciosAdmin()])
    : [[], [], []];
  let catalogoServicios: Servicio[] = [];
  let productosSelector: ProductoSelector[] = [];
  if (!esAdmin) {
    try {
      [catalogoServicios, productosSelector] = await Promise.all([listServiciosActivosSinPrecio(), listProductosSelector()]);
    } catch (err) {
      return <ErrorBox titulo="No se pudo cargar el catálogo" mensaje={err instanceof Error ? err.message : "Error"} />;
    }
  }
  const ficha = orden.ficha;
  const fotosRecepcion = orden.fotos.filter((f) => f.etapa === "recepcion");
  const fotosTrabajo = orden.fotos.filter((f) => f.etapa === "trabajo");
  const cliente = orden.cliente;
  const combustible = COMBUSTIBLE_OPCIONES.find((c) => c.value === ficha?.combustible)?.label;

  return (
    <div className="flex flex-col gap-5">
      {nueva && <div className="alert-success">Ficha guardada. Se creó la orden {numeroOrden(orden.numero)}.</div>}

      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Patente value={orden.vehiculo.patente} size="lg" />
          <div>
            <p className="font-display text-xl font-semibold text-ink-900">
              {numeroOrden(orden.numero)} <span className="text-sm font-normal text-zinc-500">· {orden.tipo_ingreso === "rapido" ? "Ingreso rápido" : "Ingreso completo"}</span>
            </p>
            <p className="text-sm text-zinc-600">
              {etiquetaVehiculo(orden.vehiculo) || "Vehículo"}
              {cliente && ` · ${[cliente.nombre, cliente.apellido].filter(Boolean).join(" ")}`}
              {cliente?.telefono && ` · ${cliente.telefono}`}
            </p>
            <p className="text-xs text-zinc-400">Ingresó {fechaHora(orden.created_at)}{orden.created_by_nombre ? ` por ${orden.created_by_nombre}` : ""}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {esAdmin ? (
            <>
              <EstadoOrdenSelect ordenId={orden.id} estado={orden.estado} />
              <a href={`/taller/ordenes/${orden.id}/pdf`} target="_blank" rel="noopener" className="btn btn-secondary min-h-11">
                PDF cliente
              </a>
              <a href={`/taller/ordenes/${orden.id}/pdf-sin-valores`} target="_blank" rel="noopener" className="btn btn-secondary min-h-11">
                PDF sin valores
              </a>
            </>
          ) : (
            <>
              {estadosPermitidos(s, orden).length > 0 ? (
                <EstadoOrdenSelect ordenId={orden.id} estado={orden.estado} opciones={estadosPermitidos(s, orden)} />
              ) : (
                <EstadoOrdenBadge estado={orden.estado} />
              )}
              <a href={`/taller/ordenes/${orden.id}/pdf-sin-valores`} target="_blank" rel="noopener" className="btn btn-secondary min-h-11">
                Descargar orden (PDF)
              </a>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="flex flex-col gap-5 xl:col-span-2">
          <Bloque titulo="Mecánico asignado">
            {orden.vista === "admin" ? (
              <MecanicoAsignadoSelect ordenId={orden.id} mecanicoId={orden.mecanico_id} mecanicoNombre={orden.mecanico_nombre} mecanicos={mecanicos} />
            ) : (
              <p className="text-base font-medium text-ink-900">
                {orden.mecanico_id && orden.mecanico_id === s.userId ? "Vos" : orden.mecanico_nombre ?? <span className="text-zinc-400">Sin asignar</span>}
              </p>
            )}
          </Bloque>

          {orden.vista === "admin" ? (
            <>
              <Bloque titulo="Servicios">
                <ServiciosAdmin ordenId={orden.id} lineas={orden.servicios} catalogo={catalogoAdmin} />
              </Bloque>
              <Bloque titulo="Repuestos e insumos">
                <ItemsAdmin ordenId={orden.id} items={orden.items} productos={productos} totales={orden.totales} />
              </Bloque>
            </>
          ) : (
            <Bloque titulo="Cargar servicios y repuestos">
              <CargaMecanico
                ordenId={orden.id}
                puedeCargar={puedeCargarLineas(s, orden)}
                servicios={catalogoServicios}
                productos={productosSelector}
                lineasServicio={orden.servicios}
                lineasItem={orden.items}
              />
            </Bloque>
          )}

          <Bloque titulo="Fotos del trabajo" accion={<FotoUploader ordenId={orden.id} etapa="trabajo" label="Agregar foto" />}>
            <FotoGaleria fotos={fotosTrabajo} puedeBorrar={esAdmin} />
          </Bloque>
        </div>

        <div className="flex flex-col gap-5">
          <Bloque titulo="Problema y diagnóstico">
            {orden.vista === "admin" ? (
              <DatosOrdenForm ordenId={orden.id} problema={orden.problema} diagnostico={orden.diagnostico} manoObra={orden.mano_obra} />
            ) : (
              <dl className="flex flex-col gap-3 text-sm">
                <div>
                  <dt className="eyebrow">Problema</dt>
                  <dd className="whitespace-pre-line text-zinc-800">{orden.problema ?? "—"}</dd>
                </div>
                <div>
                  <dt className="eyebrow">Diagnóstico</dt>
                  <dd className="whitespace-pre-line text-zinc-800">{orden.diagnostico ?? "—"}</dd>
                </div>
              </dl>
            )}
          </Bloque>

          <Bloque titulo="Ficha de ingreso">
            {!ficha ? (
              <p className="text-sm text-zinc-400">Sin ficha.</p>
            ) : (
              <div className="flex flex-col gap-4 text-sm">
                <dl className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="eyebrow">Kilometraje</dt>
                    <dd className="text-zinc-800">{ficha.kilometraje != null ? `${ficha.kilometraje.toLocaleString("es-CL")} km` : "—"}</dd>
                  </div>
                  <div>
                    <dt className="eyebrow">Combustible</dt>
                    <dd className="text-zinc-800">{combustible ?? "—"}</dd>
                  </div>
                </dl>
                <div>
                  <p className="eyebrow mb-1">Testigos encendidos</p>
                  {ficha.testigos.length === 0 ? (
                    <p className="text-zinc-400">Ninguno</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {ficha.testigos.map((t) => (
                        <span key={t} className="badge bg-amber-50 text-amber-800 ring-amber-200">
                          {t === "otro" ? ficha.testigo_otro || "Otro" : TESTIGOS.find((x) => x.value === t)?.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {ficha.tipo === "completo" && (
                  <div>
                    <p className="eyebrow mb-1">Daños</p>
                    <DamageDiagram value={ficha.danos} />
                  </div>
                )}
                {ficha.observaciones && (
                  <div>
                    <p className="eyebrow mb-1">Observaciones</p>
                    <p className="whitespace-pre-line text-zinc-800">{ficha.observaciones}</p>
                  </div>
                )}
                <div>
                  <p className="eyebrow mb-2">Fotos de recepción</p>
                  <FotoGaleria fotos={fotosRecepcion} puedeBorrar={esAdmin} />
                  <div className="mt-2">
                    <FotoUploader ordenId={orden.id} etapa="recepcion" label="Agregar foto de recepción" conComentario={false} />
                  </div>
                </div>
              </div>
            )}
          </Bloque>

          {esAdmin && (
            <Link href={`/taller/vehiculos/${orden.vehiculo.id}`} className="btn btn-ghost self-start">
              Ver historial del vehículo →
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
