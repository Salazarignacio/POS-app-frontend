import { describe, expect, it } from "vitest";
import {
  cuitValido,
  errorFactura,
  datosFactura,
  estadoComprobante,
  facturaActiva,
  FACTURA_CLIENTE,
  FACTURA_CONSUMIDOR_FINAL,
  formatearCuit,
  letraFactura,
  MONOTRIBUTO,
  RESPONSABLE_INSCRIPTO,
  SIN_FACTURA,
} from "./FacturacionService";

describe("factura electrónica", () => {
  it("un responsable inscripto hace A a inscriptos y monotributistas, B al resto", () => {
    expect(letraFactura(RESPONSABLE_INSCRIPTO, 1)).toBe("A");
    expect(letraFactura(RESPONSABLE_INSCRIPTO, 6)).toBe("A");
    expect(letraFactura(RESPONSABLE_INSCRIPTO, "13")).toBe("A");
    expect(letraFactura(RESPONSABLE_INSCRIPTO, 5)).toBe("B");
    expect(letraFactura(RESPONSABLE_INSCRIPTO, 4)).toBe("B");
    expect(letraFactura(MONOTRIBUTO, 1)).toBe("C");
    expect(letraFactura(MONOTRIBUTO, 5)).toBe("C");
  });

  it("valida y da formato al CUIT", () => {
    expect(cuitValido("20409378472")).toBe(true);
    expect(cuitValido("20-40937847-2")).toBe(true);
    expect(cuitValido("20409378473")).toBe(false);
    expect(cuitValido("2040937847")).toBe(false);
    expect(formatearCuit("20409378472")).toBe("20-40937847-2");
    expect(formatearCuit("123")).toBe("123");
  });

  it("arma los datos de factura que van con la venta", () => {
    expect(datosFactura(SIN_FACTURA)).toEqual({ modo: SIN_FACTURA });
    expect(datosFactura(FACTURA_CONSUMIDOR_FINAL, { documento: "" })).toEqual({ modo: FACTURA_CONSUMIDOR_FINAL });
    expect(datosFactura(FACTURA_CONSUMIDOR_FINAL, { documento: "30.123.456" })).toEqual({
      modo: FACTURA_CONSUMIDOR_FINAL,
      documento: "30123456",
      nombre: null,
    });
    expect(
      datosFactura(FACTURA_CLIENTE, { documento: "20-40937847-2", nombre: " Kiosco ", condicionIva: "6", domicilio: "" }),
    ).toEqual({ modo: FACTURA_CLIENTE, documento: "20409378472", nombre: "Kiosco", condicionIva: 6, domicilio: null });
  });

  it("la facturación está activa solo con los datos mínimos", () => {
    expect(facturaActiva(null)).toBe(false);
    expect(facturaActiva({ facturacion: true, cuit: "20409378472", condicionIva: MONOTRIBUTO })).toBe(false);
    expect(facturaActiva({ facturacion: true, cuit: "20409378472", condicionIva: MONOTRIBUTO, puntoVenta: 2 })).toBe(true);
    expect(facturaActiva({ facturacion: false, cuit: "20409378472", condicionIva: MONOTRIBUTO, puntoVenta: 2 })).toBe(false);
  });

  it("resume el estado del comprobante para el historial", () => {
    expect(estadoComprobante(null)).toBe(null);
    expect(estadoComprobante({ estado: "AUTORIZADO", nombre: "Factura B", numeroCompleto: "00002-00000042" })).toEqual({
      texto: "Factura B 00002-00000042",
      tono: "ok",
    });
    expect(estadoComprobante({ estado: "PENDIENTE", nombre: "Factura B" }).tono).toBe("aviso");
    expect(estadoComprobante({ estado: "RECHAZADO", nombre: "Factura A" }).texto).toBe("Factura A rechazada");
  });
});

describe("qué falta para facturar", () => {
  it("consumidor final: el documento es opcional salvo en importes altos", () => {
    expect(errorFactura(FACTURA_CONSUMIDOR_FINAL, {}, 5000)).toBe("");
    expect(errorFactura(FACTURA_CONSUMIDOR_FINAL, {}, 10_000_000)).toMatch(/DNI o CUIT/);
    expect(errorFactura(FACTURA_CONSUMIDOR_FINAL, { documento: "30123456" }, 10_000_000)).toBe("");
    expect(errorFactura(FACTURA_CONSUMIDOR_FINAL, { documento: "123" }, 50)).toMatch(/DNI/);
    expect(errorFactura(FACTURA_CONSUMIDOR_FINAL, { documento: "20409378473" }, 50)).toMatch(/CUIT/);
  });

  it("a un cliente con CUIT le pide CUIT válido, nombre y condición", () => {
    expect(errorFactura(FACTURA_CLIENTE, {}, 50)).toMatch(/CUIT/);
    expect(errorFactura(FACTURA_CLIENTE, { documento: "20409378472" }, 50)).toMatch(/nombre/);
    expect(errorFactura(FACTURA_CLIENTE, { documento: "20409378472", nombre: "X" }, 50)).toMatch(/condición/);
    expect(errorFactura(FACTURA_CLIENTE, { documento: "20409378472", nombre: "X", condicionIva: 6 }, 50)).toBe("");
    expect(errorFactura(SIN_FACTURA, {}, 50)).toBe("");
  });
});
