import { describe, expect, it } from "vitest";
import { leerMonto, nombreMedio } from "./medios";

describe("leerMonto", () => {
  it("entiende montos escritos como en Argentina", () => {
    expect(leerMonto("1500")).toBe(1500);
    expect(leerMonto("1500,50")).toBe(1500.5);
    expect(leerMonto("1.500,50")).toBe(1500.5);
    expect(leerMonto("1500.5")).toBe(1500.5);
    expect(leerMonto(" 20000 ")).toBe(20000);
    // Punto de miles, como se escribe en Argentina
    expect(leerMonto("1.500")).toBe(1500);
    expect(leerMonto("20.000")).toBe(20000);
    expect(leerMonto("1.250.000")).toBe(1250000);
  });

  it("vacío o texto no es un monto", () => {
    expect(leerMonto("")).toBeNaN();
    expect(leerMonto(null)).toBeNaN();
    expect(leerMonto("abc")).toBeNaN();
  });
});

describe("nombreMedio", () => {
  it("muestra el nombre de cada medio y avisa si la venta es de antes", () => {
    expect(nombreMedio("DEBITO")).toBe("Débito");
    expect(nombreMedio("FIADO")).toBe("Fiado");
    expect(nombreMedio(null)).toBe("Sin dato");
  });
});
