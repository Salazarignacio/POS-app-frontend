import { describe, expect, it } from "vitest";
import { productosRelevantes } from "./AiAgentService";

const catalogo = [
  { id: 1, articulo: "Yerba Playadito 1 kg", categoria: "Almacén" },
  { id: 2, articulo: "Yerba Rosamonte 500 g", categoria: "Almacén" },
  { id: 3, articulo: "Jabón en polvo Ala", categoria: "Limpieza" },
  { id: 4, articulo: "Yerba Taragüí 1 kg", categoria: "Almacén" },
  { id: 5, articulo: "Cerveza Quilmes 1 L", categoria: "Bebidas", proveedorNombre: "Quilmes" },
  { id: 6, articulo: "Gaseosa Taragui", categoria: "Bebidas" },
];
const ids = (lista) => lista.map((p) => p.id);

describe("productosRelevantes", () => {
  it("pone primero lo que tiene más palabras del pedido, aunque esté al final del catálogo", () => {
    expect(ids(productosRelevantes("aumentá 10% la yerba taragui", catalogo, 2))).toEqual([4, 1]);
  });

  it("no distingue tildes ni mayúsculas", () => {
    expect(ids(productosRelevantes("JABON", catalogo, 5))).toEqual([3]);
  });

  it("el nombre pesa más que la categoría o el proveedor", () => {
    expect(ids(productosRelevantes("quilmes bebidas", catalogo, 3))).toEqual([5, 6]);
  });

  it("respeta el límite y, sin coincidencias, manda una muestra", () => {
    expect(productosRelevantes("yerba", catalogo, 2)).toHaveLength(2);
    expect(ids(productosRelevantes("nada que ver", catalogo, 2))).toEqual([1, 2]);
  });
});
