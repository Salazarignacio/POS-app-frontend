import { beforeEach, describe, expect, it } from "vitest";
import { anotarQuitado, anulacionesAlCobrar, conMaximos, leerQuitados, limpiarQuitados } from "./control";

// Los tests corren sin navegador: localStorage mínimo en memoria
const datos = new Map();
globalThis.localStorage = {
  getItem: (k) => (datos.has(k) ? datos.get(k) : null),
  setItem: (k, v) => datos.set(k, String(v)),
  removeItem: (k) => datos.delete(k),
  clear: () => datos.clear(),
};

const pan = { id: 1, codigo: "779", articulo: "Pan", precio: 1000, originalPrecio: 1000 };

describe("anulaciones del carrito", () => {
  beforeEach(() => localStorage.clear());

  it("cada producto recuerda la mayor cantidad que tuvo", () => {
    let carrito = conMaximos([{ ...pan, cantidad: 5 }]);
    carrito = conMaximos(carrito.map((p) => ({ ...p, cantidad: 2 })));
    expect(carrito[0].maxCantidad).toBe(5);
    carrito = conMaximos(carrito.map((p) => ({ ...p, cantidad: 7 })));
    expect(carrito[0].maxCantidad).toBe(7);
  });

  it("al cobrar, lo que se bajó o se sacó del carrito es una anulación a precio de lista", () => {
    const carrito = conMaximos([{ ...pan, cantidad: 5 }]).map((p) => ({ ...p, cantidad: 2, precio: 500 }));
    anotarQuitado({ id: 2, codigo: "780", articulo: "Coca", precio: 3000, cantidad: 1, maxCantidad: 3 });

    const anulaciones = anulacionesAlCobrar(carrito);
    expect(anulaciones).toEqual([
      { productoId: 2, codigo: "780", articulo: "Coca", cantidad: 3, precioUnitario: 3000 },
      { productoId: 1, codigo: "779", articulo: "Pan", cantidad: 3, precioUnitario: 1000 },
    ]);
  });

  it("sin cambios no hay anulaciones, y limpiar borra lo anotado", () => {
    expect(anulacionesAlCobrar(conMaximos([{ ...pan, cantidad: 2 }]))).toEqual([]);
    anotarQuitado({ ...pan, cantidad: 1 });
    expect(leerQuitados()).toHaveLength(1);
    limpiarQuitados();
    expect(leerQuitados()).toEqual([]);
  });
});
