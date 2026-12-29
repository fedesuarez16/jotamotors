import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO_SERVICIOS, buscarOpciones, existeNombre, ordenarComoCotizaciones } from "../src/lib/servicios.ts";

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

const opciones = [
  { nombre: "Mantención y reparación de cálipers", categoria: "Frenos" },
  { nombre: "Cambio de aceite", categoria: null },
];

test("buscarOpciones ignora tildes, mayúsculas y orden de las palabras, y busca en la categoría", () => {
  assert.deepEqual(buscarOpciones(opciones, "CALIPERS mantencion"), [opciones[0]]);
  assert.deepEqual(buscarOpciones(opciones, "frenos"), [opciones[0]]);
  assert.deepEqual(buscarOpciones(opciones, "  "), opciones);
  assert.deepEqual(buscarOpciones(opciones, "embrague"), []);
});

test("existeNombre evita duplicados por tildes, mayúsculas o espacios, pero no por coincidencia parcial", () => {
  assert.equal(existeNombre(opciones, " cambio  de ACEITE "), true);
  assert.equal(existeNombre(opciones, "aceite"), false);
});
