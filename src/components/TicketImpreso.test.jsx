import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TicketImpreso from "./TicketImpreso";

const negocio = {
  nombre: "Almacén Rosa",
  razonSocial: "Rosa SRL",
  direccion: "Calle 1",
  cuit: "30712345671",
  condicionIva: "RESPONSABLE_INSCRIPTO",
  inicioActividades: "2020-03-01",
};
const lineas = [{ articulo: "Queso", cantidad: 1, precio: 1210, porPeso: false, iva: 21 }];
const base = { negocio, lineas, subtotal: 1210, descuento: 0, total: 1210, articulos: 1, fecha: "04/12/2026", hora: "15:00" };
const comprobante = (letra, extra = {}) => ({
  estado: "AUTORIZADO",
  letra,
  nombre: `Factura ${letra}`,
  codigoTipo: letra === "A" ? "001" : "006",
  numeroCompleto: "00002-00000042",
  fecha: "2026-12-04",
  cae: "75000000000001",
  caeVencimiento: "2026-12-14",
  docTipo: 99,
  docNro: 0,
  total: 1210,
  neto: 1000,
  iva: 210,
  alicuotas: [{ codigo: 5, porcentaje: 21, base: 1000, importe: 210 }],
  qr: "https://www.afip.gob.ar/fe/qr/?p=e30=",
  ...extra,
});
const texto = (props) => renderToStaticMarkup(<TicketImpreso {...base} {...props} />).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("ticket impreso", () => {
  it("sin factura dice que no es válido como factura", () => {
    const t = texto({ comprobante: null, txId: 5 });
    expect(t).toContain("DOCUMENTO NO VÁLIDO COMO FACTURA");
    expect(t).not.toContain("CAE");
  });

  it("una factura pendiente se imprime como ticket con el aviso", () => {
    const t = texto({ comprobante: { estado: "PENDIENTE", nombre: "Factura B" } });
    expect(t).toContain("NO VÁLIDO COMO FACTURA");
    expect(t).toContain("Factura pendiente");
  });

  it("la Factura B lleva emisor, CAE e IVA contenido", () => {
    const t = texto({ comprobante: comprobante("B") });
    expect(t).toContain("CUIT: 30-71234567-1");
    expect(t).toContain("Nº 00002-00000042");
    expect(t).toContain("A CONSUMIDOR FINAL");
    expect(t).toContain("CAE: 75000000000001");
    expect(t).toContain("Vto. CAE: 14/12/2026");
    expect(t).toMatch(/IVA contenido: \$210,00/);
    expect(t).not.toContain("NETO GRAVADO");
  });

  it("la Factura A discrimina el IVA y a un monotributista le pone la leyenda", () => {
    const t = texto({
      comprobante: comprobante("A", {
        docTipo: 80,
        docNro: 20409378472,
        receptorNombre: "Kiosco SA",
        receptorCondicion: 6,
        condicionReceptorTexto: "Responsable Monotributo",
      }),
    });
    expect(t).toContain("CUIT: 20-40937847-2");
    expect(t).toContain("Kiosco SA");
    expect(t).toMatch(/NETO GRAVADO: \$1\.000,00/);
    expect(t).toMatch(/IVA 21%: \$210,00/);
    expect(t).toContain("Ley N° 27.618");
    expect(t).toContain("1 x $1.000"); // precio sin IVA
  });

  it("imprime las leyendas con que ARCA autorizó la factura", () => {
    const leyenda = "El credito fiscal discriminado en el presente comprobante solo podra ser computado";
    expect(texto({ comprobante: comprobante("A", { leyendas: [leyenda] }) })).toContain(leyenda);
    expect(texto({ comprobante: { estado: "PENDIENTE", nombre: "Factura A", leyendas: [leyenda] } })).not.toContain(leyenda);
  });
});
