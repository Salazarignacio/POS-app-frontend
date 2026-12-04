import { describe, expect, it } from "vitest";
import { articulosDe, formatearCantidad, importe, leerPeso, sumarPeso } from "./peso";

describe("leerPeso", () => {
  it("entiende kilos con coma o punto", () => {
    expect(leerPeso("0,350")).toBe(0.35);
    expect(leerPeso("0.350")).toBe(0.35);
    expect(leerPeso("1,2")).toBe(1.2);
    expect(leerPeso(" 2 ")).toBe(2);
  });

  it("un entero de 10 o más son gramos", () => {
    expect(leerPeso("350")).toBe(0.35);
    expect(leerPeso("1250")).toBe(1.25);
    expect(leerPeso("10")).toBe(0.01);
  });

  it("acepta la unidad escrita", () => {
    expect(leerPeso("350g")).toBe(0.35);
    expect(leerPeso("350 gr")).toBe(0.35);
    expect(leerPeso("1,5kg")).toBe(1.5);
    expect(leerPeso("5 KG")).toBe(5);
  });

  it("redondea al gramo", () => {
    expect(leerPeso("0,12345")).toBe(0.123);
  });

  it("vacío, cero o texto no es un peso", () => {
    expect(leerPeso("")).toBeNaN();
    expect(leerPeso(null)).toBeNaN();
    expect(leerPeso("0")).toBeNaN();
    expect(leerPeso("0,0001")).toBeNaN();
    expect(leerPeso("abc")).toBeNaN();
    expect(leerPeso("-1")).toBeNaN();
  });
});

describe("formatearCantidad", () => {
  it("muestra kilos con 3 decimales y unidades sin decimales", () => {
    expect(formatearCantidad(0.35, true)).toBe("0,350 kg");
    expect(formatearCantidad(2, true)).toBe("2,000 kg");
    expect(formatearCantidad(3, false)).toBe("3");
    expect(formatearCantidad(1500, false)).toBe("1.500");
  });
});

describe("importe y sumas", () => {
  it("calcula el importe al centavo", () => {
    expect(importe(10000, 0.35)).toBe(3500);
    expect(importe(9999, 0.123)).toBe(1229.88);
    expect(importe(1500, 3)).toBe(4500);
  });

  it("suma pesos sin errores de coma flotante", () => {
    expect(sumarPeso(0.1, 0.2)).toBe(0.3);
    expect(sumarPeso(0.35, 0.405)).toBe(0.755);
  });

  it("un producto pesado cuenta como un artículo", () => {
    expect(articulosDe({ porPeso: true, cantidad: 0.35 })).toBe(1);
    expect(articulosDe({ porPeso: false, cantidad: 3 })).toBe(3);
  });
});
