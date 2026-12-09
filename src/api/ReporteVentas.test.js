import { describe, expect, it } from "vitest";
import { armarReporte, htmlReporte, tituloReporte, validarPeriodo } from "./ReporteVentas";

const HOY = "2026-12-09";

const venta = (id, fecha, total, extra = {}) => ({
  id,
  fecha,
  total,
  descuento: 0,
  cantidadArticulos: 1,
  medioPago: "EFECTIVO",
  usuario: "caja1",
  items: [{ productoId: 1, articulo: "Coca 1.5", cantidad: 1, subtotal: total }],
  ...extra,
});

describe("validarPeriodo", () => {
  it("acepta un período válido", () => {
    expect(validarPeriodo("2026-11-01", "2026-11-30", HOY)).toEqual({ desde: "2026-11-01", hasta: "2026-11-30" });
  });

  it("sin 'hasta' toma un solo día", () => {
    expect(validarPeriodo("2026-12-01", undefined, HOY)).toEqual({ desde: "2026-12-01", hasta: "2026-12-01" });
  });

  it("corta en hoy un 'hasta' en el futuro (por ejemplo 'este mes')", () => {
    expect(validarPeriodo("2026-12-01", "2026-12-31", HOY)).toEqual({ desde: "2026-12-01", hasta: HOY });
  });

  it.each([
    ["fechas que no existen", "2026-02-30", "2026-03-01"],
    ["texto en lugar de fecha", "noviembre", "2026-11-30"],
    ["sin fechas", undefined, undefined],
    ["inicio en el futuro", "2027-01-01", "2027-01-31"],
    ["inicio después del fin", "2026-11-30", "2026-11-01"],
    ["más de un año", "2024-01-01", "2026-12-01"],
  ])("rechaza %s", (_caso, desde, hasta) => {
    expect(() => validarPeriodo(desde, hasta, HOY)).toThrow();
  });
});

describe("armarReporte", () => {
  const ventas = [
    venta(3, "2026-11-02T10:00:00", 300, { medioPago: "DEBITO" }),
    venta(1, "2026-11-01T09:00:00", 100),
    venta(2, "2026-11-01T11:00:00", 200, { anuladaEn: "2026-11-01T12:00:00" }),
    venta(4, "2026-11-02T12:00:00", 500, {
      medioPago: "FIADO",
      clienteId: 7,
      clienteNombre: "Juan",
      descuento: 50,
      cantidadArticulos: 1,
      items: [{ productoId: 9, articulo: "Queso", cantidad: 0.35, porPeso: true, subtotal: 500 }],
    }),
  ];
  const r = armarReporte(ventas, { desde: "2026-11-01", hasta: "2026-11-02" });

  it("las anuladas se listan pero no suman", () => {
    expect(r.total).toBe(900);
    expect(r.cantidad).toBe(3);
    expect(r.promedio).toBe(300);
    expect(r.descuentos).toBe(50);
    expect(r.anuladas).toEqual({ cantidad: 1, total: 200 });
    expect(r.ventas).toHaveLength(4);
  });

  it("ordena las ventas de la más vieja a la más nueva", () => {
    expect(r.ventas.map((v) => v.id)).toEqual([1, 2, 3, 4]);
  });

  it("totaliza por medio de pago, por día y por producto", () => {
    expect(r.porMedio.map((m) => [m.medio, m.total])).toEqual([
      ["Fiado", 500],
      ["Débito", 300],
      ["Efectivo", 100],
    ]);
    expect(r.porDia).toEqual([
      { dia: "2026-11-01", cantidad: 1, total: 100 },
      { dia: "2026-11-02", cantidad: 2, total: 800 },
    ]);
    const queso = r.masVendidos.find((p) => p.articulo === "Queso");
    expect(queso).toMatchObject({ porPeso: true, cantidad: 0.35, total: 500 });
  });

  it("sin ventas da todo en cero", () => {
    const vacio = armarReporte([], { desde: HOY, hasta: HOY });
    expect(vacio).toMatchObject({ total: 0, cantidad: 0, promedio: 0, porMedio: [], masVendidos: [] });
  });
});

describe("htmlReporte", () => {
  const negocio = { nombre: "Almacén <Don Pepe>", direccion: "Calle 1", telefono: "" };
  const reporte = armarReporte(
    [venta(1, "2026-11-01T09:00:00", 1234.5, { items: [{ articulo: "<script>alert(1)</script>", cantidad: 1, subtotal: 1234.5 }] })],
    { desde: "2026-11-01", hasta: "2026-11-30" },
  );
  const html = htmlReporte(reporte, negocio, new Date(2026, 11, 9, 10, 0));

  it("escapa los textos que vienen de los datos", () => {
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Almacén &lt;Don Pepe&gt;");
  });

  it("muestra el período y los montos en formato argentino", () => {
    expect(html).toContain("del 01/11/2026 al 30/11/2026");
    expect(html).toContain("$1.234,50");
  });

  it("el título (nombre del PDF) no lleva barras", () => {
    expect(tituloReporte(reporte, negocio)).toBe("Ventas 01-11-2026 al 30-11-2026 - Almacén <Don Pepe>");
  });
});
