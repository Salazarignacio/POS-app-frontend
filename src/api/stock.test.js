import { describe, expect, it } from "vitest";
import { agregarCategoria, buscarProductos, leerCantidad, paraEnviar, soloCantidad, soloEntero, sumarUno } from "./stock";

const productos = [
  { id: 1, codigo: "779001", articulo: "Marlboro Box 20", categoria: "Cigarrillos" },
  { id: 2, codigo: "779002", articulo: "Philip Morris 20", categoria: "Cigarrillos" },
  { id: 3, codigo: "779003", articulo: "Coca 1.5", categoria: "Bebidas" },
];

describe("planillas de stock", () => {
  it("el código exacto gana sobre las coincidencias por nombre", () => {
    expect(buscarProductos(productos, "779003").map((p) => p.id)).toEqual([3]);
    expect(buscarProductos(productos, "20").map((p) => p.id)).toEqual([1, 2]);
    expect(buscarProductos(productos, "  ")).toEqual([]);
  });

  it("cada pasada por el lector suma uno y lleva el producto arriba", () => {
    let planilla = sumarUno([], productos[0]);
    planilla = sumarUno(planilla, productos[2]);
    planilla = sumarUno(planilla, productos[0]);
    expect(planilla.map((r) => [r.productoId, r.cantidad])).toEqual([
      [1, "2"],
      [3, "1"],
    ]);
  });

  it("agregar una categoría suma solo los que faltan, sin cantidad", () => {
    const planilla = agregarCategoria(sumarUno([], productos[1]), productos, "Cigarrillos");
    expect(planilla.map((r) => [r.productoId, r.cantidad])).toEqual([
      [2, "1"],
      [1, ""],
    ]);
  });

  it("solo se mandan los renglones cargados (0 cuenta como cargado)", () => {
    const planilla = [
      { productoId: 1, cantidad: "5" },
      { productoId: 2, cantidad: "" },
      { productoId: 3, cantidad: "0" },
    ];
    expect(paraEnviar(planilla)).toEqual({
      items: [
        { productoId: 1, cantidad: 5 },
        { productoId: 3, cantidad: 0 },
      ],
      sinCargar: 1,
      unidades: 5,
    });
  });

  it("las cantidades son enteras", () => {
    expect(soloEntero("1.5a")).toBe("15");
  });
});

describe("cantidades con kilos (productos por peso)", () => {
  it("deja escribir una coma con hasta 3 decimales", () => {
    expect(soloCantidad("2,350")).toBe("2,350");
    expect(soloCantidad("2.35")).toBe("2,35");
    expect(soloCantidad("1,23456")).toBe("1,234");
    expect(soloCantidad("12a")).toBe("12");
    expect(soloCantidad("3,")).toBe("3,");
  });

  it("lee la cantidad escrita y la manda en kilos", () => {
    expect(leerCantidad("2,350")).toBe(2.35);
    expect(leerCantidad("")).toBeNaN();
    const planilla = [
      { productoId: 1, cantidad: "2,5" },
      { productoId: 2, cantidad: "1" },
    ];
    expect(paraEnviar(planilla).items).toEqual([
      { productoId: 1, cantidad: 2.5 },
      { productoId: 2, cantidad: 1 },
    ]);
    expect(paraEnviar(planilla).unidades).toBe(3.5);
  });
});
