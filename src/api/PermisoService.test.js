import { describe, expect, it } from "vitest";
import { cambiosDe } from "./PermisoService";

const grilla = [
  {
    accion: "CAJA_RETIRO",
    tope: "PESOS",
    CAJERO: { estado: "AUTORIZACION", tope: null },
    ENCARGADO: { estado: "PERMITIDO", tope: null },
  },
  {
    accion: "PRODUCTO_EDITAR",
    tope: null,
    CAJERO: { estado: "NO", tope: null },
    ENCARGADO: { estado: "PERMITIDO", tope: null },
  },
];

describe("cambios de permisos", () => {
  it("solo manda lo que cambió", () => {
    const borrador = {
      "CAJERO:CAJA_RETIRO": { estado: "PERMITIDO", tope: "20.000" },
      "ENCARGADO:PRODUCTO_EDITAR": { estado: "PERMITIDO", tope: null },
    };
    expect(cambiosDe(grilla, borrador)).toEqual([
      { rol: "CAJERO", accion: "CAJA_RETIRO", estado: "PERMITIDO", tope: 20000 },
    ]);
  });

  it("el tope solo cuenta si está permitido y la acción lo admite", () => {
    const borrador = {
      "CAJERO:CAJA_RETIRO": { estado: "AUTORIZACION", tope: "5000" },
      "CAJERO:PRODUCTO_EDITAR": { estado: "NO", tope: "10" },
    };
    expect(cambiosDe(grilla, borrador)).toEqual([]);
  });

  it("un tope vacío es sin límite y uno ilegible queda marcado", () => {
    expect(cambiosDe(grilla, { "ENCARGADO:CAJA_RETIRO": { estado: "PERMITIDO", tope: "" } })).toEqual([]);
    const [c] = cambiosDe(grilla, { "ENCARGADO:CAJA_RETIRO": { estado: "PERMITIDO", tope: "mucho" } });
    expect(Number.isNaN(c.tope)).toBe(true);
  });
});
