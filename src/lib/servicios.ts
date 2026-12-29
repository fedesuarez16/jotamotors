export interface CategoriaServicio {
  categoria: string;
  servicios: string[];
}

// Ítems frecuentes del taller: mismos nombres que en taller_servicios_frecuentes.sql.
export const SERVICIOS_FRECUENTES: string[] = [
  "Alineación",
  "Reapriete del tren delantero",
  "Verificar niveles y fluidos",
  "Engrase y lubricación de puertas",
  "Servicio, mano de obra",
  "Revisión de frenos",
  "Cambio de bujías",
  "Limpieza del cuerpo de aceleración",
  "Cilindro de freno con fugas",
  "Balanceo de ruedas",
  "Cambio de líquido refrigerante",
  "Pastillas delanteras en mal estado",
  "Pastillas traseras en mal estado",
  "Juego en terminales de dirección largos",
  "Juego en terminales de dirección cortos",
  "Diagnóstico general (scanner)",
  "Insumos",
];

export const CATALOGO_SERVICIOS: CategoriaServicio[] = [
  { categoria: "Frecuentes", servicios: SERVICIOS_FRECUENTES },
  {
    categoria: "Lubricación y mantenimiento de motor",
    servicios: [
      "Cambio de aceite de motor según especificación del fabricante",
      "Cambio de filtro de aceite",
      "Cambio de filtro de aire",
      "Cambio de filtro de combustible diésel y bencina",
      "Cambio de filtro de polen o habitáculo",
      "Mantención preventiva por kilometraje",
      "Cambio de bujías y revisión del sistema de encendido",
      "Limpieza de cuerpo de aceleración y admisión",
      "Cambio de refrigerante y revisión del sistema de refrigeración",
      "Cambio de correas, tensores y kit de distribución",
      "Revisión y reparación de fugas de aceite y refrigerante",
      "Cambio de soportes de motor y caja",
      "Diagnóstico de motor con escáner",
    ],
  },
  {
    categoria: "Frenos",
    servicios: [
      "Revisión y diagnóstico del sistema de frenos",
      "Cambio de pastillas delanteras y traseras",
      "Cambio de discos delanteros y traseros",
      "Rectificación de discos y tambores",
      "Cambio de balatas y cilindros de freno",
      "Mantención y reparación de cálipers",
      "Cambio de líquido de frenos y purga",
      "Cambio de flexibles y cañerías de freno",
      "Cambio de bomba de frenos y servofreno",
      "Regulación y reparación de freno de estacionamiento",
      "Diagnóstico del sistema ABS y cambio de sensores",
    ],
  },
  {
    categoria: "Tren delantero, suspensión y dirección",
    servicios: [
      "Diagnóstico y revisión de tren delantero",
      "Reparación de tren delantero",
      "Cambio de bandejas delanteras",
      "Cambio de bujes de bandejas",
      "Cambio de rótulas de suspensión",
      "Cambio de amortiguadores delanteros",
      "Cambio de amortiguadores traseros",
      "Cambio de cazoletas y rodamientos de amortiguadores",
      "Cambio de topes y guardapolvos de amortiguadores",
      "Cambio de espirales de suspensión",
      "Cambio de bieletas",
      "Cambio de bujes de barra estabilizadora",
      "Cambio de terminales de dirección",
      "Cambio de terminales axiales",
      "Cambio de fuelles de dirección",
      "Cambio de cremallera de dirección",
      "Cambio de bomba de dirección hidráulica",
      "Cambio de mangueras de dirección hidráulica",
      "Cambio de líquido de dirección hidráulica",
      "Diagnóstico de dirección eléctrica",
      "Cambio de rodamientos de rueda",
      "Cambio de mazas de rueda",
      "Alineación de dirección",
      "Balanceo de ruedas",
    ],
  },
];

/** Minúsculas y sin tildes, para que "calipers" encuentre "cálipers". */
export function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Filtra opciones por todas las palabras escritas (en cualquier orden), en nombre o categoría. */
export function buscarOpciones<T extends { nombre: string; categoria?: string | null }>(opciones: T[], q: string): T[] {
  const palabras = normalizar(q).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return opciones;
  return opciones.filter((o) => {
    const texto = normalizar(`${o.nombre} ${o.categoria ?? ""}`);
    return palabras.every((p) => texto.includes(p));
  });
}

/** Mismo nombre sin importar tildes, mayúsculas ni espacios repetidos. */
export function mismoNombre(a: string, b: string): boolean {
  const clave = (s: string) => normalizar(s).replace(/\s+/g, " ");
  return clave(a) === clave(b);
}

export function existeNombre(opciones: { nombre: string }[], nombre: string): boolean {
  return opciones.some((o) => mismoNombre(o.nombre, nombre));
}

/** Filtra por todas las palabras escritas (en cualquier orden), en servicio o categoría. */
export function filtrarServicios(q: string): CategoriaServicio[] {
  return CATALOGO_SERVICIOS.map(({ categoria, servicios }) => ({
    categoria,
    servicios: buscarOpciones(servicios.map((nombre) => ({ nombre, categoria })), q).map((s) => s.nombre),
  })).filter((c) => c.servicios.length > 0);
}

const POS_CATEGORIA = new Map(CATALOGO_SERVICIOS.map((g, i) => [g.categoria, i]));
const POS_SERVICIO = new Map(CATALOGO_SERVICIOS.flatMap((g) => g.servicios.map((s, i) => [s.toLowerCase(), i] as const)));

/** Ordena servicios del catálogo del taller igual que el listado de Cotizaciones. Los que no están ahí van al final, por nombre. */
export function ordenarComoCotizaciones<T extends { nombre: string; categoria: string | null }>(servicios: T[]): T[] {
  const fuera = CATALOGO_SERVICIOS.length;
  const cat = (s: T) => (s.categoria === null ? undefined : POS_CATEGORIA.get(s.categoria)) ?? fuera;
  const pos = (s: T) => POS_SERVICIO.get(s.nombre.toLowerCase()) ?? Number.MAX_SAFE_INTEGER;
  return [...servicios].sort((a, b) => cat(a) - cat(b) || pos(a) - pos(b) || a.nombre.localeCompare(b.nombre, "es"));
}
