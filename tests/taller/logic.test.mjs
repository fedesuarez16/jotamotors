// Tests de la lógica pura del módulo Taller. Correr con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizarPatente,
  validarIngreso,
  calcularTotalesOrden,
  bajoStock,
  toItemMecanico,
  etiquetaItemMecanico,
  formatCantidad,
  contieneClavesMonetarias,
  asegurarSinPrecios,
  filtrarTareasDe,
  progresoTareas,
  puedeOperarTarea,
  validarProducto,
  validarUsuario,
  numeroOrden,
  parseEstadoOrden,
  validarServicio,
  toServicioMecanico,
  aVistaMecanico,
  puedeCargarLineas,
  puedeVerOrdenComo,
  puedeEditarLineas,
  estadosPermitidos,
  mostrarMarcarTerminada,
  estadoTareaDesdeCheck,
  checkDesdeEstadoTarea,
} from "../../src/lib/taller/logic.ts";

const admin = { rol: "admin", userId: null, nombre: "Administrador" };
const mec1 = { rol: "mecanico", userId: "m1", nombre: "Pedro" };

test("normalizarPatente limpia y valida", () => {
  assert.equal(normalizarPatente(" kx-pt 21 "), "KXPT21");
  assert.equal(normalizarPatente("AB·1234"), "AB1234");
  assert.equal(normalizarPatente("abc"), null);
  assert.equal(normalizarPatente(""), null);
  assert.equal(normalizarPatente("ABCDEFGHI"), null);
});

const baseIngreso = {
  patente: "kxpt21",
  vehiculo: { marca: "Toyota", modelo: "Yaris", anio: "2019" },
  cliente_id: "c1",
  tipo: "rapido",
  kilometraje: "58200",
  combustible: 50,
  testigos: [],
  danos: [],
  problema: "Mantención",
};

test("validarIngreso acepta un ingreso rápido mínimo", () => {
  const r = validarIngreso(baseIngreso);
  assert.equal(r.ok, true);
  assert.equal(r.value.patente, "KXPT21");
  assert.equal(r.value.kilometraje, 58200);
  assert.equal(r.value.vehiculo.anio, 2019);
});

test("validarIngreso exige patente válida y cliente", () => {
  assert.equal(validarIngreso({ ...baseIngreso, patente: "x" }).ok, false);
  const sinCliente = validarIngreso({ ...baseIngreso, cliente_id: null, cliente_nuevo: null });
  assert.equal(sinCliente.ok, false);
  assert.match(sinCliente.error, /cliente/i);
  const nuevo = validarIngreso({
    ...baseIngreso,
    cliente_id: null,
    cliente_nuevo: { nombre: " Ana ", apellido: "", telefono: "+569", email: "ANA@MAIL.CL", rut: "" },
  });
  assert.equal(nuevo.ok, true);
  assert.equal(nuevo.value.cliente_nuevo.nombre, "Ana");
  assert.equal(nuevo.value.cliente_nuevo.email, "ana@mail.cl");
  assert.equal(validarIngreso({ ...baseIngreso, cliente_id: null, cliente_nuevo: { nombre: "Ana", email: "malo" } }).ok, false);
});

test("validarIngreso valida km, combustible y año", () => {
  assert.equal(validarIngreso({ ...baseIngreso, kilometraje: "-5" }).ok, false);
  assert.equal(validarIngreso({ ...baseIngreso, combustible: 140 }).ok, false);
  assert.equal(validarIngreso({ ...baseIngreso, vehiculo: { anio: "1800" } }).ok, false);
  assert.equal(validarIngreso({ ...baseIngreso, kilometraje: "" }).value.kilometraje, null);
});

test("validarIngreso: el rápido descarta daños, el completo los normaliza", () => {
  const danos = [
    { vista: "izquierda", x: 130, y: -4, tipo: "golpe", nota: " puerta " },
    { vista: "techo", x: 1, y: 1, tipo: "golpe" },
    { vista: "superior", x: 10, y: 10, tipo: "explosion" },
  ];
  assert.deepEqual(validarIngreso({ ...baseIngreso, danos }).value.danos, []);
  const r = validarIngreso({ ...baseIngreso, tipo: "completo", danos });
  assert.deepEqual(r.value.danos, [{ vista: "izquierda", x: 100, y: 0, tipo: "golpe", nota: "puerta" }]);
});

test("validarIngreso filtra testigos desconocidos", () => {
  const r = validarIngreso({ ...baseIngreso, testigos: ["abs", "abs", "nave", "otro"], testigo_otro: "TPMS" });
  assert.deepEqual(r.value.testigos, ["abs", "otro"]);
  assert.equal(r.value.testigo_otro, "TPMS");
  assert.equal(validarIngreso({ ...baseIngreso, testigos: ["abs"], testigo_otro: "x" }).value.testigo_otro, null);
});

test("calcularTotalesOrden suma repuestos y mano de obra en CLP enteros", () => {
  const t = calcularTotalesOrden(
    [
      { cantidad: 1, precio_unitario: 32000 },
      { cantidad: 0.5, precio_unitario: 8900 },
    ],
    45000
  );
  assert.deepEqual(t, { repuestos: 36450, servicios: 0, mano_obra: 45000, total: 81450 });
});

test("bajoStock dispara con stock <= mínimo", () => {
  assert.equal(bajoStock({ stock: 2, stock_minimo: 3 }), true);
  assert.equal(bajoStock({ stock: 3, stock_minimo: 3 }), true);
  assert.equal(bajoStock({ stock: 4, stock_minimo: 3 }), false);
});

test("toItemMecanico deja sólo nombre, unidad, cantidad y autor", () => {
  const item = toItemMecanico({
    id: "i1",
    producto_id: "p1",
    producto_nombre: "Aceite 5W30",
    unidad: "L",
    cantidad: 4,
    precio_unitario: 9900,
    precio_costo: 6500,
  });
  assert.deepEqual(Object.keys(item).sort(), ["agregado_por", "cantidad", "id", "producto_id", "producto_nombre", "unidad"]);
});

test("etiquetaItemMecanico y formatCantidad", () => {
  assert.equal(etiquetaItemMecanico({ producto_nombre: "Aceite 5W30", cantidad: 4, unidad: "L" }), "Aceite 5W30 – 4 L");
  assert.equal(formatCantidad(0.5, "L"), "0,5 L");
  assert.equal(formatCantidad(1, "unidad"), "1 unidad");
  assert.equal(formatCantidad(2, "unidad"), "2 unidades");
  assert.equal(formatCantidad(2, "juego"), "2 juegos");
});

test("contieneClavesMonetarias detecta precios anidados", () => {
  assert.equal(contieneClavesMonetarias({ a: [{ b: { nombre: "x" } }] }), false);
  assert.equal(contieneClavesMonetarias({ items: [{ precio_unitario: 1 }] }), true);
  assert.equal(contieneClavesMonetarias({ totales: { total: 1 } }), true);
  assert.equal(contieneClavesMonetarias({ mano_obra: 0 }), true);
  assert.equal(contieneClavesMonetarias({ producto: { precio_costo: 1 } }), true);
  assert.throws(() => asegurarSinPrecios({ x: { precio_venta: 1 } }));
  assert.doesNotThrow(() => asegurarSinPrecios({ x: { nombre: "ok" } }));
});

test("filtrarTareasDe y puedeOperarTarea limitan al mecánico a lo suyo", () => {
  const tareas = [
    { id: "t1", mecanico_id: "m1" },
    { id: "t2", mecanico_id: "m2" },
    { id: "t3", mecanico_id: null },
  ];
  assert.deepEqual(filtrarTareasDe(tareas, mec1).map((t) => t.id), ["t1"]);
  assert.equal(filtrarTareasDe(tareas, admin).length, 3);
  assert.equal(puedeOperarTarea(mec1, tareas[0]), true);
  assert.equal(puedeOperarTarea(mec1, tareas[1]), false);
  assert.equal(puedeOperarTarea(admin, tareas[1]), true);
});

test("progresoTareas", () => {
  assert.deepEqual(progresoTareas([]), { realizadas: 0, total: 0, pct: 0 });
  assert.deepEqual(
    progresoTareas([{ estado: "realizada" }, { estado: "pendiente" }, { estado: "en_curso" }]),
    { realizadas: 1, total: 3, pct: 33 }
  );
});

test("validarProducto", () => {
  const ok = validarProducto({ nombre: " Filtro ", categoria: "filtro", unidad: "", stock_minimo: "2", precio_costo: "3.200", precio_venta: "5900" });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value, { nombre: "Filtro", categoria: "filtro", unidad: "unidad", stock_minimo: 2, precio_costo: 3200, precio_venta: 5900 });
  assert.equal(validarProducto({ nombre: "", categoria: "filtro" }).ok, false);
  assert.equal(validarProducto({ nombre: "X", categoria: "comida" }).ok, false);
  assert.equal(validarProducto({ nombre: "X", categoria: "filtro", stock_minimo: "-1" }).ok, false);
});

test("validarUsuario", () => {
  const ok = validarUsuario({ nombre: "Pedro", usuario: " Pedro.Soto ", password: "secreto1", rol: "mecanico" });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.usuario, "pedro.soto");
  assert.equal(validarUsuario({ nombre: "P", usuario: "pe", password: "secreto1", rol: "mecanico" }).ok, false);
  assert.equal(validarUsuario({ nombre: "P", usuario: "pedro", password: "123", rol: "mecanico" }).ok, false);
  assert.equal(validarUsuario({ nombre: "P", usuario: "pedro", password: "secreto1", rol: "root" }).ok, false);
  assert.equal(validarUsuario({ nombre: "P", usuario: "pe dro", password: "secreto1", rol: "mecanico" }).ok, false);
});

test("numeroOrden y parseEstadoOrden", () => {
  assert.equal(numeroOrden(7), "OT-00007");
  assert.equal(parseEstadoOrden("terminada"), "terminada");
  assert.equal(parseEstadoOrden("cualquiera"), null);
});

/* ---------- Servicios con precio, líneas de orden y permisos de mecánico ---------- */

test("validarServicio normaliza y exige nombre y precio", () => {
  const ok = validarServicio({ nombre: "  Cambio de aceite ", categoria: " Mantención ", precio: "25.000" });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value, { nombre: "Cambio de aceite", categoria: "Mantención", precio: 25000 });
  assert.equal(validarServicio({ nombre: "X", precio: 0 }).value.precio, 0);
  assert.equal(validarServicio({ nombre: "X", precio: "1000" }).value.categoria, null);
  assert.equal(validarServicio({ nombre: "", precio: "1000" }).ok, false);
  assert.equal(validarServicio({ nombre: "X", precio: "" }).ok, false);
  assert.equal(validarServicio({ nombre: "X", precio: null }).ok, false);
  assert.equal(validarServicio({ nombre: "X", precio: "-5" }).ok, false);
  assert.equal(validarServicio({ nombre: "X", precio: "abc" }).ok, false);
  assert.equal(validarServicio({ nombre: "x".repeat(121), precio: "1" }).ok, false);
});

test("calcularTotalesOrden incluye servicios, repuestos y mano de obra", () => {
  const t = calcularTotalesOrden(
    [{ cantidad: 2, precio_unitario: 5000 }],
    10000,
    [
      { cantidad: 1, precio_unitario: 25000 },
      { cantidad: 0.5, precio_unitario: 20001 },
    ]
  );
  assert.deepEqual(t, { repuestos: 10000, servicios: 35001, mano_obra: 10000, total: 55001 });
  assert.equal(calcularTotalesOrden([], 0).total, 0);
});

test("toServicioMecanico deja sólo campos sin precio", () => {
  const l = toServicioMecanico({
    id: "s1",
    servicio_id: "c1",
    servicio_nombre: "Escaneo",
    cantidad: "1",
    agregado_por: "m1",
    precio_unitario: 20000,
  });
  assert.deepEqual(Object.keys(l).sort(), ["agregado_por", "cantidad", "id", "realizado", "servicio_id", "servicio_nombre"]);
  assert.equal(l.cantidad, 1);
  assert.equal(l.realizado, false);
  assert.equal(toServicioMecanico({ ...l, realizado: true }).realizado, true);
  assert.equal(contieneClavesMonetarias(l), false);
});

test("aVistaMecanico convierte una orden admin sin ninguna clave monetaria", () => {
  const admin = {
    vista: "admin",
    id: "o1",
    numero: 1,
    estado: "reparacion",
    problema: "Ruido",
    diagnostico: null,
    tareas: [],
    fotos: [],
    items: [{ id: "i1", producto_id: "p1", producto_nombre: "Aceite", unidad: "L", cantidad: 4, precio_unitario: 9900, agregado_por: null }],
    servicios: [{ id: "s1", servicio_id: "c1", servicio_nombre: "Escaneo", cantidad: 1, precio_unitario: 20000, agregado_por: null }],
    mano_obra: 45000,
    totales: { repuestos: 39600, servicios: 20000, mano_obra: 45000, total: 104600 },
  };
  const m = aVistaMecanico(admin);
  assert.equal(m.vista, "mecanico");
  assert.equal(contieneClavesMonetarias(m), false);
  assert.equal(m.items.length, 1);
  assert.equal(m.servicios[0].servicio_nombre, "Escaneo");
  assert.doesNotThrow(() => asegurarSinPrecios(m));
});

test("asegurarSinPrecios bloquea servicios con precio_unitario y totales de servicios", () => {
  assert.throws(() => asegurarSinPrecios({ servicios: [{ id: "s", precio_unitario: 1 }] }));
  assert.throws(() => asegurarSinPrecios({ servicios_total: 10 }));
  assert.throws(() => asegurarSinPrecios({ x: { precio: 10 } }));
  assert.doesNotThrow(() => asegurarSinPrecios({ servicios: [{ id: "s", servicio_nombre: "A", cantidad: 1 }] }));
});

test("puedeCargarLineas: mecánico sólo si es el asignado de la orden y no está entregada", () => {
  const orden = { estado: "reparacion", mecanico_id: "m1" };
  assert.equal(puedeCargarLineas(mec1, orden), true);
  assert.equal(puedeCargarLineas({ rol: "mecanico", userId: "m3" }, orden), false);
  assert.equal(puedeCargarLineas({ rol: "mecanico", userId: null }, { estado: "reparacion", mecanico_id: null }), false);
  assert.equal(puedeCargarLineas(mec1, { estado: "reparacion", mecanico_id: null }), false);
  assert.equal(puedeCargarLineas(mec1, { ...orden, estado: "entregada" }), false);
  assert.equal(puedeCargarLineas(admin, { estado: "reparacion", mecanico_id: null }), true);
  assert.equal(puedeCargarLineas(admin, { estado: "entregada", mecanico_id: null }), true);
});

test("puedeVerOrdenComo: mecánico ve la orden si es el asignado o si la creó", () => {
  assert.equal(puedeVerOrdenComo(admin, { mecanico_id: null, created_by: null }), true);
  assert.equal(puedeVerOrdenComo(mec1, { mecanico_id: "m1", created_by: null }), true);
  assert.equal(puedeVerOrdenComo(mec1, { mecanico_id: "m2", created_by: "m1" }), true);
  assert.equal(puedeVerOrdenComo(mec1, { mecanico_id: "m2", created_by: "m2" }), false);
  assert.equal(puedeVerOrdenComo({ rol: "mecanico", userId: null }, { mecanico_id: null, created_by: null }), false);
});

test("puedeEditarLineas: el mecánico asignado edita y quita cualquier línea de su orden, antes de entregar", () => {
  const orden = { estado: "reparacion", mecanico_id: "m1" };
  assert.equal(puedeEditarLineas(mec1, orden), true); // sin importar quién cargó la línea
  assert.equal(puedeEditarLineas({ rol: "mecanico", userId: "m2" }, orden), false);
  assert.equal(puedeEditarLineas(mec1, { ...orden, estado: "entregada" }), false);
  assert.equal(puedeEditarLineas({ rol: "mecanico", userId: null }, { estado: "reparacion", mecanico_id: null }), false);
  assert.equal(puedeEditarLineas(admin, { estado: "entregada", mecanico_id: null }), true);
});

test("checkbox de tarea: marcado = realizada, desmarcado = pendiente", () => {
  assert.equal(estadoTareaDesdeCheck(true), "realizada");
  assert.equal(estadoTareaDesdeCheck(false), "pendiente");
  assert.equal(checkDesdeEstadoTarea("realizada"), true);
  assert.equal(checkDesdeEstadoTarea("en_curso"), false);
  assert.equal(checkDesdeEstadoTarea("pendiente"), false);
});

test("validarIngreso normaliza los servicios elegidos: sin repetidos ni ids inválidos", () => {
  const a = "11111111-1111-4111-8111-111111111111";
  const b = "22222222-2222-4222-8222-222222222222";
  const r = validarIngreso({ ...baseIngreso, servicios: [a, b, a, "no-es-uuid", ""] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value.servicios, [a, b]);
  const sin = validarIngreso(baseIngreso);
  assert.deepEqual(sin.value.servicios, []);
});

test("estadosPermitidos: el mecánico asignado mueve la orden hasta Terminada, nunca a Entregada", () => {
  const orden = { estado: "reparacion", mecanico_id: "m1" };
  assert.deepEqual(estadosPermitidos(mec1, orden), ["ingresada", "diagnostico", "reparacion", "terminada"]);
  assert.deepEqual(estadosPermitidos({ rol: "mecanico", userId: "m2" }, orden), []);
  assert.deepEqual(estadosPermitidos(mec1, { ...orden, estado: "entregada" }), []);
  assert.deepEqual(estadosPermitidos(admin, { estado: "entregada", mecanico_id: null }), ["ingresada", "diagnostico", "reparacion", "terminada", "entregada"]);
});

test("mostrarMarcarTerminada: sólo en órdenes todavía en curso", () => {
  for (const e of ["ingresada", "diagnostico", "reparacion"]) assert.equal(mostrarMarcarTerminada(e), true, e);
  for (const e of ["terminada", "entregada"]) assert.equal(mostrarMarcarTerminada(e), false, e);
});
