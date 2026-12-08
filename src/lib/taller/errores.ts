/** Traduce errores de Postgres/PostgREST a mensajes para el usuario. */
export function mensajeError(error: { message?: string; code?: string } | null | undefined): string {
  const msg = error?.message ?? "Error desconocido";
  if (error?.code === "23505" || msg.includes("duplicate key")) {
    if (msg.includes("patente")) return "Ya existe un vehículo con esa patente";
    if (msg.includes("usuario")) return "Ese nombre de usuario ya existe";
    if (msg.includes("productos_nombre")) return "Ya existe un producto con ese nombre";
    if (msg.includes("servicios_nombre")) return "Ya existe un servicio con ese nombre";
    if (msg.includes("email")) return "Ya existe un cliente con ese email";
    return "El registro ya existe";
  }
  if (error?.code === "23503") return "El registro está siendo usado y no se puede borrar";
  if ((msg.includes("relation") && msg.includes("does not exist")) || (msg.includes("Could not find") && msg.includes("taller_")))
    return "Faltan las tablas del módulo Taller: corré supabase/taller.sql en Supabase";
  return msg;
}
