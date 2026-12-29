// Tipos del módulo Taller. Sólo tipos: este archivo no tiene código en runtime.

export type Rol = "admin" | "mecanico";
export type EstadoOrden = "ingresada" | "diagnostico" | "reparacion" | "terminada" | "entregada";
export type EstadoTarea = "pendiente" | "en_curso" | "realizada";
export type TipoIngreso = "rapido" | "completo";
export type CategoriaProducto = "aceite" | "filtro" | "repuesto" | "insumo";
export type VistaDano = "superior" | "izquierda" | "derecha";
export type TipoDano = "rayon" | "golpe" | "cristal" | "otro";
export type Testigo =
  | "check_engine"
  | "aceite"
  | "bateria"
  | "abs"
  | "airbag"
  | "temperatura"
  | "frenos"
  | "otro";
export type EtapaFoto = "recepcion" | "trabajo";

export interface TallerSession {
  rol: Rol;
  /** null = admin por env (CRM_USER), sin fila en taller_usuarios. */
  userId: string | null;
  nombre: string;
}

export interface Dano {
  vista: VistaDano;
  /** Posición en % (0-100) dentro del dibujo de esa vista. */
  x: number;
  y: number;
  tipo: TipoDano;
  nota: string;
}

export interface TallerUsuario {
  id: string;
  nombre: string;
  usuario: string;
  rol: Rol;
  telefono: string | null;
  activo: boolean;
  created_at: string;
}

export interface Vehiculo {
  id: string;
  patente: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  kilometraje: number | null;
  cliente_id: string | null;
  created_at: string;
}

export interface ClienteResumen {
  id: string;
  nombre: string | null;
  apellido: string | null;
  telefono: string | null;
  email: string | null;
  rut: string | null;
}

export interface FichaIngreso {
  id: string;
  tipo: TipoIngreso;
  kilometraje: number | null;
  combustible: number | null;
  testigos: Testigo[];
  testigo_otro: string | null;
  danos: Dano[];
  observaciones: string | null;
  created_by_nombre: string | null;
  created_at: string;
}

export interface Tarea {
  id: string;
  orden_id: string;
  descripcion: string;
  mecanico_id: string | null;
  mecanico_nombre: string | null;
  estado: EstadoTarea;
  nota: string | null;
  realizada_at: string | null;
  created_at: string;
}

/** Ítem visto por un mecánico: SIN precios. */
export interface ItemMecanico {
  id: string;
  producto_id: string;
  producto_nombre: string;
  unidad: string;
  cantidad: number;
  /** Quién cargó la línea (null = admin por env o dato anterior). Permite al mecánico quitar sólo lo suyo. */
  agregado_por: string | null;
}

export interface ItemAdmin extends ItemMecanico {
  precio_unitario: number;
}

/** Línea de servicio de una orden vista por un mecánico: SIN precios. */
export interface ServicioOrdenMecanico {
  id: string;
  servicio_id: string;
  servicio_nombre: string;
  cantidad: number;
  agregado_por: string | null;
  realizado: boolean;
}

export interface ServicioOrdenAdmin extends ServicioOrdenMecanico {
  precio_unitario: number;
}

/** Servicio del catálogo sin precio (lo que ve el mecánico). */
export interface Servicio {
  id: string;
  nombre: string;
  categoria: string | null;
  activo: boolean;
}

export interface ServicioAdmin extends Servicio {
  precio: number;
  created_at: string;
}

/** Producto del inventario sin precios, para el selector del mecánico. */
export interface ProductoSelector {
  id: string;
  nombre: string;
  unidad: string;
}

export interface Foto {
  id: string;
  orden_id: string;
  tarea_id: string | null;
  etapa: EtapaFoto;
  comentario: string | null;
  created_by_nombre: string | null;
  created_at: string;
}

export interface TotalesOrden {
  repuestos: number;
  servicios: number;
  mano_obra: number;
  total: number;
}

interface OrdenBase {
  id: string;
  numero: number;
  estado: EstadoOrden;
  tipo_ingreso: TipoIngreso;
  problema: string | null;
  diagnostico: string | null;
  kilometraje: number | null;
  created_by: string | null;
  created_by_nombre: string | null;
  /** Mecánico asignado a la orden (el que la ve y carga servicios). */
  mecanico_id: string | null;
  mecanico_nombre: string | null;
  created_at: string;
  entregada_at: string | null;
  vehiculo: Vehiculo;
  cliente: ClienteResumen | null;
  ficha: FichaIngreso | null;
  tareas: Tarea[];
  fotos: Foto[];
}

export interface OrdenMecanico extends OrdenBase {
  vista: "mecanico";
  items: ItemMecanico[];
  servicios: ServicioOrdenMecanico[];
}

export interface OrdenAdmin extends OrdenBase {
  vista: "admin";
  items: ItemAdmin[];
  servicios: ServicioOrdenAdmin[];
  mano_obra: number;
  totales: TotalesOrden;
}

export type OrdenDetalle = OrdenAdmin | OrdenMecanico;

/** Tarjeta de kanban / fila de listado. `total` sólo viene para admin. */
export interface OrdenResumen {
  id: string;
  numero: number;
  estado: EstadoOrden;
  tipo_ingreso: TipoIngreso;
  problema: string | null;
  created_at: string;
  patente: string;
  vehiculo_label: string;
  cliente_nombre: string | null;
  mecanicos: string[];
  progreso: { realizadas: number; total: number; pct: number };
  total?: number;
}

export interface Producto {
  id: string;
  nombre: string;
  categoria: CategoriaProducto;
  unidad: string;
  stock: number;
  stock_minimo: number;
  activo: boolean;
}

export interface ProductoAdmin extends Producto {
  precio_costo: number;
  precio_venta: number;
}

export interface MovimientoStock {
  id: string;
  producto_id: string;
  producto_nombre: string;
  tipo: "entrada" | "salida" | "devolucion" | "ajuste";
  cantidad: number;
  costo_unitario: number | null;
  proveedor: string | null;
  nota: string | null;
  orden_id: string | null;
  created_by_nombre: string | null;
  created_at: string;
}

export interface ClienteNuevoInput {
  nombre: string;
  apellido?: string | null;
  telefono?: string | null;
  email?: string | null;
  rut?: string | null;
}

export interface IngresoInput {
  patente: string;
  vehiculo?: { marca?: string | null; modelo?: string | null; anio?: string | number | null };
  cliente_id?: string | null;
  cliente_nuevo?: ClienteNuevoInput | null;
  tipo: TipoIngreso;
  kilometraje?: string | number | null;
  combustible?: number | null;
  testigos?: string[];
  testigo_otro?: string | null;
  danos?: Partial<Dano>[] | unknown[];
  problema?: string | null;
  observaciones?: string | null;
  /** Ids de servicios del catálogo elegidos al recibir el auto. */
  servicios?: string[];
}

export interface IngresoValido {
  patente: string;
  vehiculo: { marca: string | null; modelo: string | null; anio: number | null };
  cliente_id: string | null;
  cliente_nuevo: { nombre: string; apellido: string | null; telefono: string | null; email: string | null; rut: string | null } | null;
  tipo: TipoIngreso;
  kilometraje: number | null;
  combustible: number | null;
  testigos: Testigo[];
  testigo_otro: string | null;
  danos: Dano[];
  problema: string | null;
  observaciones: string | null;
  servicios: string[];
}

export interface ProductoInput {
  nombre?: string | null;
  categoria?: string | null;
  unidad?: string | null;
  stock_minimo?: string | number | null;
  precio_costo?: string | number | null;
  precio_venta?: string | number | null;
}

export interface ProductoValido {
  nombre: string;
  categoria: CategoriaProducto;
  unidad: string;
  stock_minimo: number;
  precio_costo: number;
  precio_venta: number;
}

export interface ServicioInput {
  nombre?: string | null;
  categoria?: string | null;
  precio?: string | number | null;
}

export interface ServicioValido {
  nombre: string;
  categoria: string | null;
  precio: number;
}

export interface UsuarioInput {
  nombre?: string | null;
  usuario?: string | null;
  password?: string | null;
  rol?: string | null;
  telefono?: string | null;
}

export interface UsuarioValido {
  nombre: string;
  usuario: string;
  password: string;
  rol: Rol;
  telefono: string | null;
}

export type Resultado<T> = { ok: true; value: T } | { ok: false; error: string };
