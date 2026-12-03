import { describe, expect, it } from "vitest";
import { agregarCategoria, buscarProductos, paraEnviar, soloEntero, sumarUno } from "./stock";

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
