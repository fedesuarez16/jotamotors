"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; exact?: boolean };

const ADMIN: Item[] = [
  { href: "/taller", label: "Tablero", exact: true },
  { href: "/taller/ordenes", label: "Órdenes" },
  { href: "/taller/ingreso/nuevo", label: "Nuevo ingreso" },
  { href: "/taller/mecanico", label: "Tareas" },
  { href: "/taller/vehiculos", label: "Vehículos" },
  { href: "/taller/inventario", label: "Inventario" },
  { href: "/taller/servicios", label: "Servicios" },
  { href: "/taller/mecanicos", label: "Mecánicos" },
];

const MECANICO: Item[] = [
  { href: "/taller/mecanico", label: "Mis órdenes" },
  { href: "/taller/ingreso/nuevo", label: "Nuevo ingreso" },
];

export function TallerNav({ rol, stockBajo }: { rol: "admin" | "mecanico"; stockBajo: number }) {
  const pathname = usePathname();
  const items = rol === "admin" ? ADMIN : MECANICO;
  return (
    <nav className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="flex w-max gap-2">
        {items.map((it) => {
          const active = it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(`${it.href}/`);
          return (
            <Link key={it.href} href={it.href} className={`chip px-4 py-2 text-sm ${active ? "chip-active" : ""}`}>
              {it.label}
              {it.href === "/taller/inventario" && stockBajo > 0 && (
                <span className="rounded-full bg-m-red px-1.5 text-[10px] font-bold leading-4 text-white">{stockBajo}</span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
