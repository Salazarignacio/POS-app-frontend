import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  armarProductos,
  clasificar,
  detectarColumnas,
  eanValido,
  leerCodigo,
  leerHoja,
  paraEnviar,
} from "./importarExcel";

// EAN-13 con su dígito verificador correcto
function ean(base12) {
  const d = base12.split("").map(Number).reverse();
  const suma = d.reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0);
  return base12 + ((10 - (suma % 10)) % 10);
}

/** Arma un .xlsx de verdad (escrito y vuelto a leer), como lo que sube la clienta. */
function libroDe(filas, ajustar) {
  const hoja = XLSX.utils.aoa_to_sheet(filas);
  if (ajustar) ajustar(hoja);
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, "Lista");
  return XLSX.read(XLSX.write(libro, { type: "array", bookType: "xlsx" }));
}

const A = ean("779000000001");
const B = ean("779000000002");
const C = ean("779000000003");

describe("detectarColumnas", () => {
  it("reconoce los títulos aunque estén escritos distinto y no estén en la primera fila", () => {
    const hoja = leerHoja(
      libroDe([
        ["Distribuidora El Sol - Lista de precios octubre"],
        [],
        ["Cód. Barras", "Descripción", "Rubro", "P. Costo", "P.V.P."],
        [A, "Yerba 1 kg", "Almacén", 2000, 2800],
      ]),
    );
    expect(detectarColumnas(hoja.textos)).toEqual({
      filaTitulos: 2,
      columnas: { codigo: 0, articulo: 1, categoria: 2, costo: 3, sugerido: 4 },
    });
  });

  it("con un código interno y un EAN, el código es el EAN", () => {
    const { columnas } = detectarColumnas([["Código", "EAN", "Artículo", "Precio"]]);
    expect(columnas.codigo).toBe(1);
    expect(columnas.costo).toBe(3);
  });

  it("'Precio' solo es el costo y 'Precio de venta' el sugerido", () => {
    const { columnas } = detectarColumnas([["EAN", "Producto", "Precio", "Precio de venta", "Familia"]]);
    expect(columnas).toEqual({ codigo: 0, articulo: 1, costo: 2, sugerido: 3, categoria: 4 });
  });

  it("sin títulos reconocibles devuelve -1 para elegirlas a mano", () => {
    expect(detectarColumnas([["a", "b"], [A, "Yerba"]]).filaTitulos).toBe(-1);
  });
});

describe("leerCodigo", () => {
  it("un EAN guardado como número sale completo, no como 7,79E+12", () => {
    expect(leerCodigo(7790000000017, "7.79E+12")).toBe("7790000000017");
  });
  it("un código con formato de texto conserva los ceros de adelante", () => {
    expect(leerCodigo(12345678905, "0012345678905")).toBe("0012345678905");
    expect(leerCodigo("0012345678905", "0012345678905")).toBe("0012345678905");
  });
  it("saca espacios y acepta códigos con letras", () => {
    expect(leerCodigo(" 779 0000 ", " 779 0000 ")).toBe("7790000");
    expect(leerCodigo("AB-12", "AB-12")).toBe("AB-12");
  });
});

describe("eanValido", () => {
  it("controla el dígito verificador de EAN-13, EAN-8 y UPC", () => {
    expect(eanValido(A)).toBe(true);
    expect(eanValido("7790895000997")).toBe(true);
    expect(eanValido("7790895000998")).toBe(false);
    expect(eanValido("96385074")).toBe(true);
    expect(eanValido("036000291452")).toBe(true);
  });
  it("los códigos internos (otros largos o con letras) no se controlan", () => {
    expect(eanValido("G1")).toBe(true);
    expect(eanValido("12345")).toBe(true);
  });
});

describe("armarProductos", () => {
  const filas = [
    ["EAN", "Descripción", "Categoría", "Costo", "Sugerido"],
    [Number(A), "  Yerba   1 kg ", "Almacén", 2000, 2800],
    [B, "Fideos", "Almacén", "$1.000,50", ""],
    ["LÁCTEOS", "", "", "", ""],
    [],
    [C, "Sin precio", "", "", ""],
    ["", "Sin código", "", 100, ""],
    ["7790895000998", "EAN mal", "", 100, ""],
    [A, "Repetido", "", 100, ""],
  ];
  const hoja = leerHoja(libroDe(filas));
  const deteccion = detectarColumnas(hoja.textos);

  it("usa el sugerido, y si no viene el costo más el margen redondeado", () => {
    const productos = armarProductos(hoja, deteccion, { usarSugerido: true, margen: 40, redondeo: 50 });
    expect(productos[0]).toMatchObject({ fila: 2, codigo: A, articulo: "Yerba 1 kg", categoria: "Almacén", precio: 2800, problema: null });
    // 1000,50 * 1,4 = 1400,70 -> a $50: 1400
    expect(productos[1]).toMatchObject({ fila: 3, codigo: B, costo: 1000.5, precio: 1400, problema: null });
  });

  it("sin usar el sugerido, todos salen del costo", () => {
    const productos = armarProductos(hoja, deteccion, { usarSugerido: false, margen: 50, redondeo: 0 });
    expect(productos[0].precio).toBe(3000);
  });

  it("saltea filas vacías y títulos de sección, y marca los problemas con la fila del Excel", () => {
    const productos = armarProductos(hoja, deteccion, { margen: 0 });
    expect(productos.map((p) => [p.fila, p.problema])).toEqual([
      [2, null],
      [3, null],
      [6, "Sin precio"],
      [7, "Sin código"],
      [8, "El código de barras no es válido (revisá que no le falte ni sobre un dígito)"],
      [9, "Código repetido (ya está en la fila 2)"],
    ]);
  });

  it("recorta nombres y categorías largos al tamaño de la base", () => {
    const h = leerHoja(libroDe([["EAN", "Nombre", "Rubro", "Precio"], [A, "x".repeat(150), "c".repeat(80), 10]]));
    const [p] = armarProductos(h, detectarColumnas(h.textos));
    expect(p.articulo).toHaveLength(100);
    expect(p.categoria).toHaveLength(50);
  });

  it("lee códigos guardados como número sin perder dígitos", () => {
    const h = leerHoja(
      libroDe([["EAN", "Nombre", "Precio"], [Number(A), "Yerba", 10]], (hoja) => {
        hoja.A2.z = "General";
      }),
    );
    expect(armarProductos(h, detectarColumnas(h.textos))[0].codigo).toBe(A);
  });
});

describe("clasificar y paraEnviar", () => {
  const productos = [
    { fila: 2, codigo: A, articulo: "Yerba", categoria: "", precio: 2800, problema: null },
    { fila: 3, codigo: B, articulo: "Fideos", categoria: "", precio: 1400, problema: null },
    { fila: 4, codigo: C, articulo: "Arroz", categoria: "", precio: 900, problema: null },
    { fila: 5, codigo: "", articulo: "Malo", categoria: "", precio: 10, problema: "Sin código" },
  ];
  const catalogo = [
    { id: 7, codigo: B, articulo: "Fideos Don Vicente", precio: 1200 },
    { id: 8, codigo: ` ${C} `, articulo: "Arroz", precio: 900 },
  ];

  it("separa nuevos, los que cambian de precio, los iguales y los problemas", () => {
    const c = clasificar(productos, catalogo);
    expect(c.map((p) => p.estado)).toEqual(["nuevo", "cambia", "igual", "problema"]);
    expect(c[1].actual).toEqual({ id: 7, articulo: "Fideos Don Vicente", precio: 1200 });
  });

  it("manda solo nuevos y cambios, sin los destildados", () => {
    const c = clasificar(productos, catalogo);
    expect(paraEnviar(c).map((p) => p.fila)).toEqual([2, 3]);
    expect(paraEnviar(c, new Set([2]))).toEqual([{ fila: 3, codigo: B, articulo: "Fideos", categoria: "", precio: 1400 }]);
  });
});
