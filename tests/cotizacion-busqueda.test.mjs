import { test } from "node:test";
import assert from "node:assert/strict";
import { filtroBusquedaCotizaciones } from "../src/lib/cotizacion.ts";

test("búsqueda vacía no filtra", () => {
  assert.equal(filtroBusquedaCotizaciones(""), null);
  assert.equal(filtroBusquedaCotizaciones("   "), null);
  assert.equal(filtroBusquedaCotizaciones(undefined), null);
});

test("texto busca en cliente, email, teléfono, vehículo y patente", () => {
  assert.equal(
    filtroBusquedaCotizaciones("  juan "),
    "cliente_nombre.ilike.*juan*,cliente_email.ilike.*juan*,cliente_telefono.ilike.*juan*,vehiculo.ilike.*juan*,patente.ilike.*juan*"
  );
});

test("un número o COT-xxxxx también busca por número de cotización", () => {
  for (const q of ["12", "COT-00012", "cot-12", "#12"]) {
    const f = filtroBusquedaCotizaciones(q);
    assert.ok(f.includes("numero.eq.12"), `${q} → ${f}`);
  }
});

test("caracteres reservados de PostgREST no pueden inyectar filtros", () => {
  const f = filtroBusquedaCotizaciones("juan),estado.eq.enviada,(x*%:\"\\");
  assert.ok(!/[()"\\%:]/.test(f.replace(/\.ilike\.|\.eq\./g, "")), f);
  assert.equal(f.split(",").length, 5, f);
});

test("sólo caracteres reservados equivale a búsqueda vacía", () => {
  assert.equal(filtroBusquedaCotizaciones(",()*"), null);
});
