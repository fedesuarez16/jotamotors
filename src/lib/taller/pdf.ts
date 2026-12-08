// PDF de la orden de trabajo. buildOrdenPdf (con valores) sólo se genera con sesión admin;
// buildOrdenPdfSinValores (sin precios, totales ni mano de obra) es el que puede bajar un mecánico.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { winAnsi, wrap } from "@/lib/cotizacion-pdf";
import { formatCLP } from "@/lib/cotizacion";
import { ESTADO_ORDEN_LABEL, ESTADO_TAREA_LABEL, TESTIGOS, formatCantidad, numeroOrden, subtotalItem } from "./logic";
import type { OrdenAdmin, OrdenMecanico } from "./types";

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 48;
const INK = rgb(0.094, 0.094, 0.106);
const MUTED = rgb(0.443, 0.443, 0.478);
const LINE = rgb(0.894, 0.894, 0.906);
const HEAD_BG = rgb(0.98, 0.98, 0.98);
const BRAND_RED = rgb(0.878, 0.188, 0.243);
const BRAND_NAVY = rgb(0.114, 0.239, 0.62);
const BRAND_SKY = rgb(0.122, 0.702, 0.902);

function fecha(iso: string): string {
  return new Date(iso).toLocaleDateString("es-CL", { timeZone: "America/Santiago" });
}

export async function buildOrdenPdf(o: OrdenAdmin): Promise<Uint8Array> {
  return renderOrdenPdf(o, true);
}

/** Misma plantilla, pero sólo con cantidades: sin precios, subtotales, totales ni mano de obra. */
export async function buildOrdenPdfSinValores(o: OrdenMecanico): Promise<Uint8Array> {
  return renderOrdenPdf(o, false);
}

async function renderOrdenPdf(o: OrdenAdmin | OrdenMecanico, conValores: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const logo = await doc.embedJpg(await readFile(join(process.cwd(), "public", "logo-jotamotors.jpeg")));
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const empresa = process.env.EMPRESA_NOMBRE || "Jotamotors";
  const lineasEmpresa = [process.env.EMPRESA_DIRECCION, process.env.EMPRESA_TELEFONO, process.env.EMPRESA_EMAIL].filter(
    (l): l is string => Boolean(l)
  );
  const numero = numeroOrden(o.numero);
  doc.setTitle(`Orden de trabajo ${numero}`);
  doc.setAuthor(empresa);

  let page: PDFPage = doc.addPage(A4);
  const width = A4[0] - MARGIN * 2;
  const right = MARGIN + width;
  let y = A4[1] - MARGIN;

  const text = (s: string, x: number, yy: number, opts: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb> } = {}) =>
    page.drawText(winAnsi(s), { x, y: yy, font: opts.font ?? regular, size: opts.size ?? 10, color: opts.color ?? INK });
  const textRight = (s: string, r: number, yy: number, font: PDFFont = regular, size = 10, color = INK) =>
    text(s, r - font.widthOfTextAtSize(winAnsi(s), size), yy, { font, size, color });
  const hr = (yy: number) => page.drawLine({ start: { x: MARGIN, y: yy }, end: { x: right, y: yy }, thickness: 0.75, color: LINE });
  const ensureSpace = (needed: number) => {
    if (y - needed >= MARGIN + 20) return;
    page = doc.addPage(A4);
    y = A4[1] - MARGIN;
  };
  const section = (title: string) => {
    ensureSpace(30);
    text(title, MARGIN, y, { font: bold, size: 8, color: MUTED });
    y -= 15;
  };
  const paragraph = (s: string, size = 10) => {
    for (const l of wrap(s, regular, size, width)) {
      ensureSpace(14);
      text(l, MARGIN, y, { size });
      y -= size + 4;
    }
    y -= 8;
  };

  // Encabezado
  const logoSize = 44;
  page.drawImage(logo, { x: MARGIN, y: y - logoSize, width: logoSize, height: logoSize });
  text(empresa, MARGIN + logoSize + 12, y - 16, { font: bold, size: 20 });
  lineasEmpresa.forEach((l, i) => text(l, MARGIN + logoSize + 12, y - 34 - i * 13, { size: 9, color: MUTED }));
  textRight("ORDEN DE TRABAJO", right, y - 14, bold, 14);
  textRight(numero, right, y - 30, regular, 10, MUTED);
  textRight(`Ingreso: ${fecha(o.created_at)}`, right, y - 44, regular, 9, MUTED);
  textRight(`Estado: ${ESTADO_ORDEN_LABEL[o.estado]}`, right, y - 57, regular, 9, MUTED);
  y -= Math.max(70, 44 + lineasEmpresa.length * 13);
  const third = width / 3;
  page.drawRectangle({ x: MARGIN, y: y + 1, width: third, height: 2, color: BRAND_RED });
  page.drawRectangle({ x: MARGIN + third, y: y + 1, width: third, height: 2, color: BRAND_NAVY });
  page.drawRectangle({ x: MARGIN + third * 2, y: y + 1, width: width - third * 2, height: 2, color: BRAND_SKY });
  hr(y);
  y -= 22;

  // Cliente y vehículo
  const col2 = MARGIN + width / 2;
  text("CLIENTE", MARGIN, y, { font: bold, size: 8, color: MUTED });
  text("VEHÍCULO", col2, y, { font: bold, size: 8, color: MUTED });
  y -= 15;
  const c = o.cliente;
  const cliente = [
    [c?.nombre, c?.apellido].filter(Boolean).join(" ") || "Sin cliente",
    c?.rut ? `RUT: ${c.rut}` : null,
    c?.telefono,
    c?.email,
  ].filter(Boolean) as string[];
  const v = o.vehiculo;
  const km = o.kilometraje ?? o.ficha?.kilometraje;
  const vehiculo = [
    `Patente: ${v.patente}`,
    [v.marca, v.modelo, v.anio].filter(Boolean).join(" ") || null,
    km != null ? `Kilometraje: ${km.toLocaleString("es-CL")} km` : null,
  ].filter(Boolean) as string[];
  cliente.forEach((l, i) => text(l, MARGIN, y - i * 14, { font: i === 0 ? bold : regular }));
  vehiculo.forEach((l, i) => text(l, col2, y - i * 14, { font: i === 0 ? bold : regular }));
  y -= Math.max(cliente.length, vehiculo.length) * 14 + 16;

  if (o.problema) {
    section("MOTIVO DE INGRESO");
    paragraph(o.problema);
  }
  if (o.diagnostico) {
    section("DIAGNÓSTICO");
    paragraph(o.diagnostico);
  }
  if (o.ficha && (o.ficha.testigos.length || o.ficha.danos.length)) {
    section("ESTADO AL INGRESO");
    const testigos = o.ficha.testigos
      .map((t) => (t === "otro" ? o.ficha?.testigo_otro || "Otro" : TESTIGOS.find((x) => x.value === t)?.label ?? t))
      .join(", ");
    if (testigos) paragraph(`Testigos encendidos: ${testigos}`, 9);
    if (o.ficha.danos.length)
      paragraph(`Daños registrados: ${o.ficha.danos.map((d) => d.nota || d.tipo).join("; ")}`, 9);
  }
  if (conValores && o.tareas.length) {
    section("TRABAJOS");
    for (const t of o.tareas) {
      ensureSpace(14);
      text(`- ${t.descripcion}`, MARGIN, y, { size: 10 });
      textRight(ESTADO_TAREA_LABEL[t.estado], right, y, regular, 9, MUTED);
      y -= 14;
    }
    y -= 10;
  }

  // Tablas de servicios y de repuestos. Con valores: cantidad, precio unitario y subtotal. Sin valores: sólo cantidad.
  const cols = conValores ? { cant: MARGIN + width * 0.66, precio: MARGIN + width * 0.83 } : { cant: right - 8, precio: right - 8 };
  const nameWidth = conValores ? width * 0.55 : width * 0.78;
  const drawTabla = (titulo: string, filas: { nombre: string; cantidad: string; precio?: number; subtotal?: number }[]) => {
    if (!filas.length) return;
    const drawHead = () => {
      page.drawRectangle({ x: MARGIN, y: y - 8, width, height: 24, color: HEAD_BG });
      text(titulo, MARGIN + 8, y, { font: bold, size: 8, color: MUTED });
      textRight("CANT.", cols.cant, y, bold, 8, MUTED);
      if (conValores) {
        textRight("PRECIO UNIT.", cols.precio, y, bold, 8, MUTED);
        textRight("SUBTOTAL", right - 8, y, bold, 8, MUTED);
      }
      y -= 26;
    };
    ensureSpace(60);
    drawHead();
    for (const f of filas) {
      const lines = wrap(f.nombre, regular, 10, nameWidth);
      const rowHeight = lines.length * 13 + 10;
      if (y - rowHeight < MARGIN + 20) {
        page = doc.addPage(A4);
        y = A4[1] - MARGIN;
        drawHead();
      }
      lines.forEach((l, i) => text(l, MARGIN + 8, y - i * 13));
      textRight(f.cantidad, cols.cant, y);
      if (conValores) {
        textRight(formatCLP(f.precio ?? 0), cols.precio, y);
        textRight(formatCLP(f.subtotal ?? 0), right - 8, y);
      }
      y -= rowHeight - 4;
      hr(y + 6);
      y -= 6;
    }
    y -= 8;
  };

  const cantidadServicio = (n: number) => Number(n).toLocaleString("es-CL", { maximumFractionDigits: 2 });
  drawTabla(
    "SERVICIOS",
    o.servicios.map((sv) => ({
      nombre: sv.servicio_nombre,
      cantidad: cantidadServicio(sv.cantidad),
      ...("precio_unitario" in sv ? { precio: sv.precio_unitario, subtotal: subtotalItem(sv) } : {}),
    }))
  );
  drawTabla(
    "REPUESTOS E INSUMOS",
    o.items.map((it) => ({
      nombre: it.producto_nombre,
      cantidad: formatCantidad(it.cantidad, it.unidad),
      ...("precio_unitario" in it ? { precio: it.precio_unitario, subtotal: subtotalItem(it) } : {}),
    }))
  );

  if (o.vista === "admin" && conValores) {
    // Totales
    ensureSpace(100);
    y -= 10;
    textRight("SERVICIOS", cols.precio, y, regular, 10, MUTED);
    textRight(formatCLP(o.totales.servicios), right - 8, y);
    y -= 16;
    textRight("REPUESTOS", cols.precio, y, regular, 10, MUTED);
    textRight(formatCLP(o.totales.repuestos), right - 8, y);
    y -= 16;
    textRight("MANO DE OBRA", cols.precio, y, regular, 10, MUTED);
    textRight(formatCLP(o.totales.mano_obra), right - 8, y);
    y -= 22;
    textRight("TOTAL", cols.precio, y, bold, 11);
    textRight(formatCLP(o.totales.total), right - 8, y, bold, 13);
    y -= 30;
    ensureSpace(20);
    text("Valores netos en pesos chilenos. Documento informativo: no reemplaza boleta ni factura.", MARGIN, y, {
      size: 8,
      color: MUTED,
    });
  }

  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const footer = winAnsi(`${numero} · Página ${i + 1} de ${pages.length}`);
    p.drawText(footer, { x: A4[0] - MARGIN - regular.widthOfTextAtSize(footer, 8), y: MARGIN / 2, font: regular, size: 8, color: MUTED });
  });

  return doc.save();
}
