import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, parseSession } from "@/lib/auth";

// Módulo Taller: lo único que puede abrir un mecánico. El detalle de una orden
// además se valida en el server (sólo órdenes donde es el mecánico asignado o que creó él).
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const RUTAS_MECANICO = [
  /^\/taller\/mecanico\/?$/,
  /^\/taller\/ingreso(\/.*)?$/,
  new RegExp(`^/taller/ordenes/${UUID}/?$`),
  new RegExp(`^/taller/ordenes/${UUID}/pdf-sin-valores$`),
  new RegExp(`^/taller/fotos/${UUID}$`),
  /^\/taller\/api\/fotos$/,
];

export async function middleware(req: NextRequest) {
  const session = await parseSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (session) {
    if (session.rol === "mecanico" && !RUTAS_MECANICO.some((r) => r.test(req.nextUrl.pathname))) {
      const url = req.nextUrl.clone();
      url.pathname = "/taller/mecanico";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const from = req.nextUrl.pathname + req.nextUrl.search;
  if (from !== "/") url.searchParams.set("from", from);
  return NextResponse.redirect(url);
}

export const config = {
  // Todo menos /login, assets de Next y archivos estáticos de /public.
  matcher: ["/((?!login|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpe?g|svg|webp|ico)$).*)"],
};
