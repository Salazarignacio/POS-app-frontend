import { afterEach, describe, expect, it, vi } from "vitest";
import { calcularPrecioNuevo, candidatosPara, cruzarListaConCatalogo, indexarCatalogo, normalizar, parsearPrecio } from "./PreciosIA";

describe("parsearPrecio", () => {
  it.each([
    ["$1.234,50", 1234.5],
    ["1.234", 1234],
    ["1,234.50", 1234.5],
    ["850,5", 850.5],
    ["1,500", 1500],
    ["$ 999", 999],
    [1234.5, 1234.5],
  ])("convierte %j en %d", (entrada, esperado) => {
    expect(parsearPrecio(entrada)).toBe(esperado);
  });

  it.each([["", null], ["sin precio", null], [null, null], ["0", null], [NaN, null]])(
    "devuelve null para %j",
    (entrada, esperado) => {
      expect(parsearPrecio(entrada)).toBe(esperado);
    },
  );
});

describe("normalizar", () => {
  it("saca acentos, mayúsculas y signos, y unifica la coma decimal", () => {
    expect(normalizar("  Café Molido LA VIRGINIA 1,5 Kg!! ")).toBe("cafe molido la virginia 1.5 kg");
  });
});

describe("calcularPrecioNuevo", () => {
  it("aplica el margen y redondea al múltiplo pedido", () => {
    expect(calcularPrecioNuevo(1000, 30, 50)).toBe(1300);
    expect(calcularPrecioNuevo(1010, 30, 50)).toBe(1300); // 1313 -> 1300
    expect(calcularPrecioNuevo(1030, 30, 50)).toBe(1350); // 1339 -> 1350
  });

  it("sin redondeo deja dos decimales", () => {
    expect(calcularPrecioNuevo(99.99, 10, 0)).toBe(109.99);
  });
});

describe("cruzarListaConCatalogo", () => {
  const catalogo = [
    { id: 1, codigo: "7790001", articulo: "Yerba Playadito 1 kg" },
    { id: 2, codigo: "7790002", articulo: "Galletitas Oreo 118 g" },
    { id: 3, codigo: "", articulo: "Coca Cola 2,25 L" },
  ];

  afterEach(() => vi.unstubAllGlobals());

  it("empareja por código y por nombre sin llamar a la IA", async () => {
    const fetchEspia = vi.fn();
    vi.stubGlobal("fetch", fetchEspia);

    const { coincidencias, sinEncontrar } = await cruzarListaConCatalogo(
      [
        { codigo: "779-0001", articulo: "YERBA PLAYADITO X 1KG", precio: "$4.500,00" },
        { codigo: "", articulo: "coca cola 2.25 l", precio: "3200" },
        { codigo: "", articulo: "Producto que no existe", precio: "100" },
        { codigo: "", articulo: "Sin precio", precio: "" },
      ],
      catalogo,
    );

    expect(coincidencias.map((c) => [c.producto.id, c.origen, c.item.precioLista])).toEqual([
      [1, "codigo", 4500],
      [3, "nombre", 3200],
    ]);
    // Los ítems sin precio se descartan; los que no se parecen a nada quedan sin encontrar
    expect(sinEncontrar.map((i) => i.articulo)).toEqual(["Producto que no existe"]);
    expect(fetchEspia).not.toHaveBeenCalled();
  });

  it("acepta lo que elige la IA solo si estaba entre los candidatos", async () => {
    const respuestaIA = {
      matches: [
        { i: 0, id: 2, confianza: "alta" }, // candidato válido
        { i: 1, id: 1, confianza: "alta" }, // inventado: no era candidato de ese ítem
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(respuestaIA) } }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const { coincidencias, sinEncontrar } = await cruzarListaConCatalogo(
      [
        { codigo: "", articulo: "Galletitas Oreo rellenas 118g", precio: "1500" },
        { codigo: "", articulo: "Coca Cola Zero 2,25 L", precio: "3000" },
      ],
      catalogo,
    );

    expect(coincidencias).toHaveLength(1);
    expect(coincidencias[0]).toMatchObject({ producto: { id: 2 }, origen: "ia", confianza: "alta" });
    expect(sinEncontrar.map((i) => i.articulo)).toEqual(["Coca Cola Zero 2,25 L"]);
  });
});

describe("candidatosPara", () => {
  const catalogo = [
    { id: 1, articulo: "Galletitas Oreo 118 g" },
    { id: 2, articulo: "Detergente Magistral 500 ml" },
    { id: 3, articulo: "Galletas de arroz Gallo" },
    { id: 4, articulo: "Oreo bañadas 118 g" },
  ];
  const indice = indexarCatalogo(catalogo);

  it("ordena por parecido y deja afuera lo que no comparte nada", () => {
    // "Galletas de arroz Gallo" solo comparte el comienzo de una palabra: no llega al mínimo de parecido
    expect(candidatosPara("GALLETITAS OREO X 118GR", indice)).toEqual([1, 4]);
    expect(candidatosPara("Detergente Magistral", indice)).toEqual([2]);
  });

  it("cuenta palabras que empiezan igual (galletitas / galletas)", () => {
    expect(candidatosPara("Galletitas de arroz", indice)).toEqual([3, 1]);
  });

  it("sin palabras en común no hay candidatos", () => {
    expect(candidatosPara("Fernet Branca", indice)).toEqual([]);
  });
});
