// Importar la lista de un proveedor desde Excel, sin IA: se leen las columnas tal como vienen.
import * as XLSX from "xlsx";
import { calcularPrecioNuevo, parsearPrecio } from "./PreciosIA";

export const CAMPOS = [
  { id: "codigo", texto: "Código (EAN)" },
  { id: "articulo", texto: "Nombre" },
  { id: "costo", texto: "Precio costo" },
  { id: "sugerido", texto: "Precio sugerido" },
  { id: "categoria", texto: "Categoría" },
];

export const MAX_POR_IMPORTACION = 20000;
const MAX_CODIGO = 50;
const MAX_ARTICULO = 100;
const MAX_CATEGORIA = 50;
const FILAS_PARA_BUSCAR_TITULOS = 25;

// Palabras de los títulos de columna que suelen usar los proveedores, con qué tan seguras son
const PALABRAS = {
  sugerido: [
    [3, ["precio sugerido", "sugerido", "pvp", "p v p", "precio venta", "precio de venta", "venta", "precio publico", "precio al publico", "publico"]],
  ],
  costo: [
    [3, ["precio costo", "precio de costo", "costo", "p costo", "precio lista", "precio de lista", "lista", "neto", "precio neto", "mayorista"]],
    [1, ["precio", "importe", "valor", "unitario"]],
  ],
  codigo: [
    [3, ["ean", "ean13", "ean 13", "codigo de barras", "codigo barras", "cod barras", "cod de barras", "cod barra", "barras", "barra", "gtin", "upc"]],
    [2, ["codigo", "cod"]],
    [1, ["sku", "ref", "referencia"]],
  ],
  articulo: [[3, ["descripcion", "articulo", "producto", "nombre", "detalle", "desc"]]],
  categoria: [
    [3, ["categoria", "rubro", "familia", "seccion", "linea", "grupo", "subrubro"]],
    [1, ["tipo"]],
  ],
};

/** "Cód. Barras" -> "cod barras" */
export function normalizarTitulo(texto) {
  return (texto ?? "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Qué campo parece ser una columna por su título, y con qué seguridad (0 si ninguno). */
export function puntajeTitulo(texto) {
  const t = ` ${normalizarTitulo(texto)} `;
  const candidatos = [];
  if (t.trim() === "") return candidatos;
  for (const [campo, grupos] of Object.entries(PALABRAS)) {
    let mejor = 0;
    for (const [puntaje, palabras] of grupos) {
      if (palabras.some((p) => t.includes(` ${p} `))) mejor = Math.max(mejor, puntaje);
    }
    if (mejor > 0) candidatos.push({ campo, puntaje: mejor });
  }
  return candidatos;
}

/** Asigna cada campo a la columna que mejor le corresponde (una columna, un campo). */
function asignar(titulos) {
  const candidatos = [];
  titulos.forEach((texto, col) => {
    for (const c of puntajeTitulo(texto)) candidatos.push({ ...c, col });
  });
  // Primero los más seguros; a igual seguridad, la columna de más a la izquierda
  candidatos.sort((a, b) => b.puntaje - a.puntaje || a.col - b.col);
  const columnas = Object.fromEntries(CAMPOS.map((c) => [c.id, null]));
  const usadas = new Set();
  let total = 0;
  for (const c of candidatos) {
    if (columnas[c.campo] != null || usadas.has(c.col)) continue;
    columnas[c.campo] = c.col;
    usadas.add(c.col);
    total += c.puntaje;
  }
  return { columnas, total };
}

/**
 * Busca la fila de títulos entre las primeras filas (algunas listas traen el nombre del proveedor arriba).
 * Devuelve { filaTitulos, columnas }; filaTitulos es -1 si no encontró títulos reconocibles.
 */
export function detectarColumnas(filasTexto) {
  let mejor = { filaTitulos: -1, columnas: Object.fromEntries(CAMPOS.map((c) => [c.id, null])), total: 0 };
  const hasta = Math.min(filasTexto.length, FILAS_PARA_BUSCAR_TITULOS);
  for (let i = 0; i < hasta; i++) {
    const { columnas, total } = asignar(filasTexto[i] || []);
    const tienePrecio = columnas.costo != null || columnas.sugerido != null;
    if (columnas.articulo == null || (!tienePrecio && columnas.codigo == null)) continue;
    if (total > mejor.total) mejor = { filaTitulos: i, columnas, total };
  }
  return { filaTitulos: mejor.filaTitulos, columnas: mejor.columnas };
}

/** "A", "B", ..., "AA" */
export function letraColumna(i) {
  return XLSX.utils.encode_col(i);
}

/**
 * Lee la primera hoja con datos del libro. Devuelve las celdas dos veces: el valor (para números exactos)
 * y el texto como se ve en Excel (para códigos con ceros adelante), y el número de fila real de cada una.
 */
export function leerHoja(libro) {
  const nombre = libro.SheetNames.find((n) => libro.Sheets[n]?.["!ref"]) ?? libro.SheetNames[0];
  const hoja = libro.Sheets[nombre];
  if (!hoja || !hoja["!ref"]) return { nombre, valores: [], textos: [], primeraFila: 1 };
  const opciones = { header: 1, defval: "", blankrows: true };
  const valores = XLSX.utils.sheet_to_json(hoja, { ...opciones, raw: true });
  const textos = XLSX.utils.sheet_to_json(hoja, { ...opciones, raw: false });
  const primeraFila = XLSX.utils.decode_range(hoja["!ref"]).s.r + 1;
  return { nombre, valores, textos, primeraFila };
}

/** El código tal como se ve; si Excel lo guardó como número (7,79E+12), el número entero completo. */
export function leerCodigo(valor, texto) {
  const t = (texto ?? "").toString().replace(/\s+/g, "");
  if (/^\d+$/.test(t)) return t;
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return Number.isInteger(valor) ? BigInt(valor).toString() : String(valor);
  }
  return (valor ?? "").toString().replace(/\s+/g, "");
}

function leerPrecio(valor, texto) {
  if (typeof valor === "number") return Number.isFinite(valor) && valor > 0 ? valor : null;
  return parsearPrecio(texto ?? valor);
}

const limpiarTexto = (s) => (s ?? "").toString().trim().replace(/\s+/g, " ");

/** Dígito verificador de EAN-8, UPC-A (12) y EAN-13. Otros largos (códigos internos) no se controlan. */
export function eanValido(codigo) {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(codigo)) return true;
  const digitos = codigo.split("").map(Number);
  const verificador = digitos.pop();
  const suma = digitos.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10 === verificador;
}

/**
 * Arma los productos de la hoja. Cada uno lleva { fila, codigo, articulo, categoria, costo, sugerido, precio,
 * problema }. Se saltean las filas vacías y los títulos de sección (sin precio y con un solo dato).
 * Precio: el sugerido si viene (y usarSugerido), si no el costo más el margen, redondeado.
 */
export function armarProductos(hoja, { filaTitulos, columnas }, { usarSugerido = true, margen = 0, redondeo = 0 } = {}) {
  const celda = (fila, campo) => {
    const col = columnas[campo];
    if (col == null) return { valor: "", texto: "" };
    return { valor: hoja.valores[fila]?.[col] ?? "", texto: hoja.textos[fila]?.[col] ?? "" };
  };
  const productos = [];
  const vistos = new Map();
  for (let i = filaTitulos + 1; i < hoja.valores.length; i++) {
    const c = celda(i, "codigo");
    const codigo = leerCodigo(c.valor, c.texto);
    const articulo = limpiarTexto(celda(i, "articulo").texto);
    const categoria = limpiarTexto(celda(i, "categoria").texto).slice(0, MAX_CATEGORIA);
    const ct = celda(i, "costo");
    const st = celda(i, "sugerido");
    const costo = leerPrecio(ct.valor, ct.texto);
    const sugerido = leerPrecio(st.valor, st.texto);
    // Vacía o título de sección ("LÁCTEOS"): sin precio y sin código y nombre a la vez
    if (costo == null && sugerido == null && (!codigo || !articulo)) continue;

    let precio = null;
    if (sugerido != null && (usarSugerido || costo == null)) precio = sugerido;
    else if (costo != null) precio = calcularPrecioNuevo(costo, margen, redondeo);
    if (precio != null) precio = Math.round(precio * 100) / 100;

    const fila = hoja.primeraFila + i;
    let problema = null;
    if (!codigo) problema = "Sin código";
    else if (codigo.length > MAX_CODIGO) problema = `El código tiene más de ${MAX_CODIGO} caracteres`;
    else if (!eanValido(codigo)) problema = "El código de barras no es válido (revisá que no le falte ni sobre un dígito)";
    else if (!articulo) problema = "Sin nombre";
    else if (precio == null || precio <= 0) problema = "Sin precio";
    else if (vistos.has(codigo.toLowerCase())) problema = `Código repetido (ya está en la fila ${vistos.get(codigo.toLowerCase())})`;
    if (codigo && !vistos.has(codigo.toLowerCase())) vistos.set(codigo.toLowerCase(), fila);

    productos.push({
      fila,
      codigo,
      articulo: articulo.slice(0, MAX_ARTICULO),
      categoria,
      costo,
      sugerido,
      precio,
      problema,
    });
  }
  return productos;
}

/**
 * Compara con el catálogo por código: estado "nuevo", "cambia" (otro precio), "igual" o "problema".
 * A los existentes se les agrega { actual: { id, articulo, precio } }.
 */
export function clasificar(productos, catalogo) {
  const porCodigo = new Map();
  for (const p of catalogo || []) {
    if (p?.codigo) porCodigo.set(p.codigo.toString().trim().toLowerCase(), p);
  }
  return productos.map((p) => {
    if (p.problema) return { ...p, estado: "problema" };
    const existente = porCodigo.get(p.codigo.toLowerCase());
    if (!existente) return { ...p, estado: "nuevo" };
    const actual = { id: existente.id, articulo: existente.articulo, precio: existente.precio };
    const igual = Math.abs((Number(existente.precio) || 0) - p.precio) < 0.005;
    return { ...p, estado: igual ? "igual" : "cambia", actual };
  });
}

/** Lo que se manda al servidor: los nuevos y los que cambian de precio, menos los destildados. */
export function paraEnviar(clasificados, excluidas = new Set()) {
  return clasificados
    .filter((p) => (p.estado === "nuevo" || p.estado === "cambia") && !excluidas.has(p.fila))
    .map(({ fila, codigo, articulo, categoria, precio }) => ({ fila, codigo, articulo, categoria, precio }));
}
