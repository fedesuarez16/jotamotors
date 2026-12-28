import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO_SERVICIOS, ordenarComoCotizaciones } from "../src/lib/servicios.ts";

test("ordena categorías y servicios igual que el catálogo de Cotizaciones; lo desconocido va al final", () => {
  const [g0, g1] = CATALOGO_SERVICIOS;
  const entrada = [
    { nombre: "Zeta propio", categoria: "Otra cosa" },
    { nombre: g1.servicios[1], categoria: g1.categoria },
    { nombre: g0.servicios[2], categoria: g0.categoria },
    { nombre: g1.servicios[0], categoria: g1.categoria },
    { nombre: "Alfa propio", categoria: null },
  ];
  assert.deepEqual(
    ordenarComoCotizaciones(entrada).map((s) => s.nombre),
    [g0.servicios[2], g1.servicios[0], g1.servicios[1], "Alfa propio", "Zeta propio"]
  );
});
