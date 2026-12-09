import { beforeEach, describe, expect, it } from "vitest";
import { AUTORIZACION_REQUERIDA, anotarQuitado, anulacionesAlCobrar, conAutorizacion, conMaximos, leerQuitados, limpiarQuitados } from "./control";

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

describe("autorización en la caja", () => {
  const falta = (mensaje) => Object.assign(new Error(mensaje), { codigo: AUTORIZACION_REQUERIDA });

  it("sin necesidad de autorización no pide nada", async () => {
    const pedir = async () => { throw new Error("no debería pedir"); };
    expect(await conAutorizacion(async () => "ok", pedir)).toBe("ok");
  });

  it("pide autorización y la vuelve a pedir si la que dieron no alcanza", async () => {
    const usadas = [];
    const operacion = async (autorizacion) => {
      usadas.push(autorizacion);
      if (autorizacion !== "de-la-duena") throw falta(autorizacion ? "marta no puede autorizar esto" : "Hace falta autorización");
      return "anulada";
    };
    const firmas = ["de-marta", "de-la-duena"];
    const motivos = [];
    const pedir = async (motivo) => {
      motivos.push(motivo);
      return firmas.shift();
    };
    expect(await conAutorizacion(operacion, pedir)).toBe("anulada");
    expect(usadas).toEqual([null, "de-marta", "de-la-duena"]);
    expect(motivos[1]).toMatch(/marta no puede/);
  });

  it("pasa la operación exacta que mandó el servidor, para atar la autorización a ella", async () => {
    const error = Object.assign(new Error("Esa autorización ya se usó. Hace falta autorización: retiro de $100."), {
      codigo: AUTORIZACION_REQUERIDA,
      motivo: "Hace falta autorización: retiro de $100.",
    });
    const pedidos = [];
    let primera = true;
    await conAutorizacion(
      async () => {
        if (primera) {
          primera = false;
          throw error;
        }
        return "ok";
      },
      async (mensaje, operacion) => {
        pedidos.push([mensaje, operacion]);
        return "firma";
      },
    );
    expect(pedidos).toEqual([[error.message, "Hace falta autorización: retiro de $100."]]);
  });

  it("otros errores no piden autorización", async () => {
    await expect(conAutorizacion(async () => { throw new Error("sin caja"); }, async () => "x")).rejects.toThrow("sin caja");
  });
});
