import { test } from "node:test";
import assert from "node:assert/strict";
import { quitarItem } from "../src/lib/cotizacion.ts";

const vacio = () => ({ key: 99, descripcion: "", cantidad: 1, precio: "" });

test("quita el ítem indicado y deja el resto en orden", () => {
  const items = [
    { key: 1, descripcion: "Aceite", cantidad: 1, precio: "100" },
    { key: 2, descripcion: "Filtro", cantidad: 1, precio: "50" },
    { key: 3, descripcion: "Frenos", cantidad: 2, precio: "80" },
  ];
  assert.deepEqual(quitarItem(items, 2, vacio).map((it) => it.key), [1, 3]);
});

test("quitar el último ítem deja una fila vacía en vez de una lista vacía", () => {
  const items = [{ key: 1, descripcion: "Aceite", cantidad: 3, precio: "100" }];
  assert.deepEqual(quitarItem(items, 1, vacio), [vacio()]);
});

test("una key inexistente no cambia nada", () => {
  const items = [{ key: 1, descripcion: "Aceite", cantidad: 1, precio: "100" }];
  assert.deepEqual(quitarItem(items, 42, vacio), items);
});
