import { beforeEach, describe, expect, it } from "vitest";
import { leerNegocioGuardado, normalizarNegocio, NOMBRE_POR_DEFECTO } from "./NegocioService";

// Los tests corren sin navegador: localStorage mínimo en memoria
const datos = new Map();
globalThis.localStorage = {
  getItem: (k) => (datos.has(k) ? datos.get(k) : null),
  setItem: (k, v) => datos.set(k, String(v)),
  removeItem: (k) => datos.delete(k),
  clear: () => datos.clear(),
};

describe("datos del negocio", () => {
  beforeEach(() => localStorage.clear());

  it("siempre hay un nombre", () => {
    expect(normalizarNegocio(null).nombre).toBe(NOMBRE_POR_DEFECTO);
    expect(normalizarNegocio({ nombre: "   " }).nombre).toBe(NOMBRE_POR_DEFECTO);
    expect(normalizarNegocio({ nombre: " Almacén Rosa " }).nombre).toBe("Almacén Rosa");
  });

  it("dirección y teléfono vacíos quedan como texto vacío", () => {
    expect(normalizarNegocio({ nombre: "X", direccion: null, telefono: "  " })).toMatchObject({
      nombre: "X",
      direccion: "",
      telefono: "",
      facturacion: false,
      puntoVenta: null,
    });
  });

  it("lee lo guardado en el navegador, o el nombre por defecto si no hay nada o está roto", () => {
    expect(leerNegocioGuardado().nombre).toBe(NOMBRE_POR_DEFECTO);
    localStorage.setItem("negocio", "{roto");
    expect(leerNegocioGuardado().nombre).toBe(NOMBRE_POR_DEFECTO);
    localStorage.setItem("negocio", JSON.stringify({ nombre: "Almacén Rosa", telefono: "11 2345-6789" }));
    expect(leerNegocioGuardado()).toMatchObject({ nombre: "Almacén Rosa", direccion: "", telefono: "11 2345-6789" });
  });
  it("conserva los datos fiscales (para no borrarlos al guardar el nombre)", () => {
    const n = normalizarNegocio({
      nombre: "Almacén",
      facturacion: true,
      razonSocial: " Almacén SRL ",
      cuit: "20409378472",
      condicionIva: "RESPONSABLE_INSCRIPTO",
      inicioActividades: "2020-03-01",
      puntoVenta: 2,
    });
    expect(n).toMatchObject({
      facturacion: true,
      razonSocial: "Almacén SRL",
      cuit: "20409378472",
      condicionIva: "RESPONSABLE_INSCRIPTO",
      inicioActividades: "2020-03-01",
      puntoVenta: 2,
    });
  });
});
