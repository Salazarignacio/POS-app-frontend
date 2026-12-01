import { describe, expect, it } from "vitest";
import { pareceConsultaDeVentas } from "./ResumenVentas";

describe("pareceConsultaDeVentas", () => {
  it.each(["¿Cómo me fue hoy?", "cuánto vendí ayer", "qué fue lo más vendido esta semana", "ticket promedio del mes"])(
    "reconoce %j como consulta de ventas",
    (pregunta) => {
      expect(pareceConsultaDeVentas(pregunta)).toBe(true);
    },
  );

  it.each(["Aumentá 10% la yerba", "creá el proveedor Pepsi", "imprimí etiquetas de Arcor"])(
    "no confunde %j con una consulta de ventas",
    (pedido) => {
      expect(pareceConsultaDeVentas(pedido)).toBe(false);
    },
  );

  it("entiende seguimientos cortos de una pregunta de ventas", () => {
    const historial = [
      { role: "user", content: "¿cuánto vendí hoy?" },
      { role: "assistant", content: "Vendiste $50.000" },
    ];
    expect(pareceConsultaDeVentas("¿y el martes?", historial)).toBe(true);
    // Un pedido largo ya no es un seguimiento (la regla toma como seguimiento lo de menos de 60 caracteres)
    const pedidoLargo = "Aumentá un 10% todos los productos de la marca Arcor y después avisame cuáles cambiaron";
    expect(pareceConsultaDeVentas(pedidoLargo, historial)).toBe(false);
  });
});
