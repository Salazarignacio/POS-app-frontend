/**
 * Lógica de las planillas de stock (entrada y conteo), sin pantalla, para poder probarla.
 * Una planilla es una lista de renglones { productoId, codigo, articulo, categoria, cantidad } donde
 * cantidad es un texto ("" = todavía sin cargar).
 */

export const TIPOS = {
  VENTA: { texto: "Venta", clase: "venta" },
  ENTRADA: { texto: "Entrada", clase: "entrada" },
  CONTEO: { texto: "Conteo", clase: "conteo" },
  EDICION: { texto: "Edición", clase: "edicion" },
  ALTA: { texto: "Alta", clase: "alta" },
  BAJA: { texto: "Baja", clase: "baja" },
};

const renglon = (p, cantidad) => ({
  productoId: p.id,
  codigo: p.codigo,
  articulo: p.articulo,
  categoria: p.categoria || "",
  cantidad,
});

/** Busca por código exacto o, si no, por nombre o código que contengan el texto. */
export function buscarProductos(productos, texto, limite = 8) {
  const t = texto.trim().toLowerCase();
  if (!t) return [];
  const exacto = productos.filter((p) => (p.codigo || "").toLowerCase() === t);
  if (exacto.length) return exacto;
  return productos
    .filter((p) => (p.articulo || "").toLowerCase().includes(t) || (p.codigo || "").toLowerCase().includes(t))
    .slice(0, limite);
}

/**
 * Suma 1 al producto (cada pasada por el lector cuenta una unidad); si no estaba, lo agrega arriba con 1.
 * Si estaba sin cargar, queda en 1.
 */
export function sumarUno(planilla, producto) {
  const i = planilla.findIndex((r) => r.productoId === producto.id);
  if (i === -1) return [renglon(producto, "1"), ...planilla];
  const actual = leerCantidad(planilla[i].cantidad) || 0;
  const nuevo = { ...planilla[i], cantidad: String(actual + 1) };
  return [nuevo, ...planilla.filter((_, j) => j !== i)];
}

/** Agrega todos los productos de una categoría que falten, sin cantidad (para contarlos uno por uno). */
export function agregarCategoria(planilla, productos, categoria) {
  const ya = new Set(planilla.map((r) => r.productoId));
  const nuevos = productos
    .filter((p) => (p.categoria || "") === categoria && !ya.has(p.id))
    .sort((a, b) => (a.articulo || "").localeCompare(b.articulo || ""))
    .map((p) => renglon(p, ""));
  return [...planilla, ...nuevos];
}

/** Renglones listos para mandar ({ productoId, cantidad }) y cuántos quedaron sin cargar. */
export function paraEnviar(planilla) {
  const cargados = planilla.filter((r) => r.cantidad !== "" && r.cantidad != null);
  return {
    items: cargados.map((r) => ({ productoId: r.productoId, cantidad: leerCantidad(r.cantidad) })),
    sinCargar: planilla.length - cargados.length,
    unidades: Math.round(cargados.reduce((s, r) => s + (leerCantidad(r.cantidad) || 0), 0) * 1000) / 1000,
  };
}

/** Solo dígitos: las cantidades son unidades enteras. */
export const soloEntero = (texto) => texto.replace(/\D/g, "").slice(0, 7);

/**
 * Cantidad de la planilla mientras se escribe: dígitos y, para los productos por peso, una coma (o punto)
 * con hasta 3 decimales ("2,350" kg).
 */
export function soloCantidad(texto) {
  const limpio = texto.replace(/[^\d.,]/g, "").replace(".", ",");
  const [entero, ...resto] = limpio.split(",");
  const decimales = resto.join("").replace(/\D/g, "").slice(0, 3);
  return limpio.includes(",") ? `${entero.slice(0, 7)},${decimales}` : entero.slice(0, 7);
}

/** "2,350" → 2.35; "" → NaN. */
export const leerCantidad = (texto) => {
  const t = String(texto ?? "").trim();
  return t === "" ? NaN : Number(t.replace(",", "."));
};

/** "1 producto", "3 productos" */
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
