import { describe, expect, it } from "vitest";
import {
  buscarEscaneado,
  codigoParaServidor,
  crearRenglon,
  datosIniciales,
  esCodigoDeBarras,
  validarArticulo,
} from "./fueraCatalogo";

describe("datosIniciales", () => {
  it("un código escaneado se guarda y el nombre queda vacío", () => {
    expect(esCodigoDeBarras("7790895000997")).toBe(true);
    expect(datosIniciales("7790895000997")).toEqual({ nombre: "", codigo: "7790895000997" });
  });

  it("un texto es el nombre, con mayúscula", () => {
    expect(datosIniciales("  caramelos sueltos ")).toEqual({ nombre: "Caramelos sueltos", codigo: null });
    expect(datosIniciales("g1")).toEqual({ nombre: "G1", codigo: null });
  });

  it("vacío (abierto con el botón)", () => {
    expect(datosIniciales("")).toEqual({ nombre: "", codigo: null });
  });
});

describe("validarArticulo", () => {
  it("acepta precios escritos a la argentina", () => {
    expect(validarArticulo({ nombre: " Papitas   chicas ", precio: "1.500", cantidad: "2" })).toEqual({
      articulo: "Papitas chicas",
      precio: 1500,
      cantidad: 2,
    });
    expect(validarArticulo({ nombre: "Caramelo", precio: "50,5", cantidad: "" })).toEqual({
      articulo: "Caramelo",
      precio: 50.5,
      cantidad: 1,
    });
  });

  it.each([
    ["sin nombre", { nombre: " ", precio: "100", cantidad: "1" }],
    ["nombre muy largo", { nombre: "x".repeat(101), precio: "100", cantidad: "1" }],
    ["sin precio", { nombre: "Algo", precio: "", cantidad: "1" }],
    ["precio cero", { nombre: "Algo", precio: "0", cantidad: "1" }],
    ["precio con letras", { nombre: "Algo", precio: "mil", cantidad: "1" }],
    ["cantidad con coma", { nombre: "Algo", precio: "100", cantidad: "1,5" }],
    ["cantidad cero", { nombre: "Algo", precio: "100", cantidad: "0" }],
  ])("rechaza %s", (_caso, datos) => {
    expect(validarArticulo(datos).error).toBeTruthy();
  });
});

describe("renglones del carrito", () => {
  const articulo = { articulo: "Papitas", precio: 1500, cantidad: 1 };

  it("no chocan con los códigos del catálogo y no se marcan como rebajados", () => {
    const r = crearRenglon(articulo, "7790001");
    expect(r).toMatchObject({ id: null, codigo: "fuera:7790001", fueraCatalogo: true, originalPrecio: null });
  });

  it("dos cargados sin código tienen claves distintas", () => {
    expect(crearRenglon(articulo).codigo).not.toBe(crearRenglon(articulo).codigo);
  });

  it("al servidor va el código escaneado, nunca la clave interna", () => {
    expect(codigoParaServidor(crearRenglon(articulo, "7790001"))).toBe("7790001");
    expect(codigoParaServidor(crearRenglon(articulo))).toBeNull();
    expect(codigoParaServidor({ id: 5, codigo: "123" })).toBe("123");
  });

  it("encuentra el renglón de un código escaneado para sumarle uno", () => {
    const carrito = [{ id: 1, codigo: "7790001" }, crearRenglon(articulo, "7790001")];
    expect(buscarEscaneado(carrito, "7790001")?.fueraCatalogo).toBe(true);
    expect(buscarEscaneado(carrito, "999")).toBeUndefined();
    expect(buscarEscaneado(carrito, null)).toBeUndefined();
  });
});
