import { requirePageAdmin } from "@/lib/taller/session";
import { listUsuarios } from "@/lib/taller/repo";
import { ErrorBox, fechaCorta } from "../_components/ui";
import { NuevoUsuarioForm, UsuarioAcciones } from "./MecanicosControles";
import type { TallerUsuario } from "@/lib/taller/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mecánicos — Taller" };

export default async function MecanicosPage() {
  await requirePageAdmin();
  let usuarios: TallerUsuario[] = [];
  try {
    usuarios = await listUsuarios();
  } catch (err) {
    return <ErrorBox titulo="No se pudieron cargar los usuarios" mensaje={err instanceof Error ? err.message : "Error"} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="card card-body">
        <h3 className="section-title mb-1">Alta de usuario del taller</h3>
        <p className="mb-4 text-sm text-zinc-500">
          Los mecánicos ingresan con su usuario y contraseña desde el mismo login del CRM y sólo ven el módulo Taller, sin precios. El administrador principal sigue
          siendo el usuario actual del CRM.
        </p>
        <NuevoUsuarioForm />
      </section>

      {usuarios.length === 0 ? (
        <div className="empty">
          <p className="text-sm text-zinc-500">Todavía no hay mecánicos.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {usuarios.map((u) => (
            <li key={u.id} className={`card flex flex-wrap items-center justify-between gap-3 p-4 ${u.activo ? "" : "opacity-60"}`}>
              <div>
                <p className="font-medium text-ink-900">
                  {u.nombre}{" "}
                  <span className={`badge ml-1 ${u.rol === "admin" ? "bg-ink-900 text-white ring-ink-900" : "bg-zinc-100 text-zinc-700 ring-zinc-200"}`}>
                    {u.rol === "admin" ? "Administrador" : "Mecánico"}
                  </span>
                  {!u.activo && <span className="badge ml-1 bg-red-50 text-red-700 ring-red-200">Baja</span>}
                </p>
                <p className="text-xs text-zinc-500">
                  usuario: <span className="font-mono">{u.usuario}</span>
                  {u.telefono ? ` · ${u.telefono}` : ""} · alta {fechaCorta(u.created_at)}
                </p>
              </div>
              <UsuarioAcciones u={u} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
