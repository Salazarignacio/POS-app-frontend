// Artículos que no están cargados en el catálogo y hay que vender igual (algo que llegó sin cargar, un
// producto suelto). El servidor los acepta sin productoId, con el permiso VENTA_FUERA_CATALOGO: por
// defecto el cajero necesita autorización y el encargado no. No tocan el stock y quedan con su nombre
// en el historial, para cargarlos después.
import { leerMonto } from "./medios";

export const ACCION_FUERA_CATALOGO = "VENTA_FUERA_CATALOGO";
const MAX_NOMBRE = 100; // como venta_item.articulo
const MAX_PRECIO = 100_000_000;
const MAX_CANTIDAD = 999;

/** ¿Lo que se escribió o escaneó parece un código de barras (y no un nombre)? */
export const esCodigoDeBarras = (texto) => /^\d{4,}$/.test(String(texto ?? "").trim());

/** Cómo arranca el cartel según lo que se buscó: un código escaneado se guarda; un texto, es el nombre. */
export function datosIniciales(texto) {
  const t = String(texto ?? "").trim();
  if (!t) return { nombre: "", codigo: null };
  if (esCodigoDeBarras(t)) return { nombre: "", codigo: t };
  return { nombre: t.charAt(0).toUpperCase() + t.slice(1), codigo: null };
}

/** Valida lo que escribió el cajero. Devuelve { articulo, precio, cantidad } o { error }. */
export function validarArticulo({ nombre, precio, cantidad }) {
  const articulo = String(nombre ?? "").trim().replace(/\s+/g, " ");
  if (!articulo) return { error: "Escribí qué se está vendiendo" };
  if (articulo.length > MAX_NOMBRE) return { error: `El nombre puede tener hasta ${MAX_NOMBRE} letras` };
  const p = leerMonto(precio);
  if (!(p > 0)) return { error: "Escribí el precio" };
  if (p > MAX_PRECIO) return { error: "Es demasiado: revisá el precio" };
  const c = Number(String(cantidad ?? "").trim() || 1);
  if (!Number.isInteger(c) || c < 1) return { error: "La cantidad tiene que ser un número entero" };
  if (c > MAX_CANTIDAD) return { error: "Es demasiado: revisá la cantidad" };
  return { articulo, precio: Math.round(p * 100) / 100, cantidad: c };
}

/**
 * Renglón del carrito. El carrito identifica los renglones por "codigo", así que lleva uno propio que no
 * choca con los del catálogo; el código escaneado (si lo hubo) viaja aparte y es el que se guarda en la venta.
 */
export function crearRenglon({ articulo, precio, cantidad }, codigoEscaneado = null) {
  const clave = codigoEscaneado || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return {
    id: null,
    codigo: `fuera:${clave}`,
    codigoEscaneado: codigoEscaneado || null,
    articulo,
    precio,
    originalPrecio: null, // sin precio de lista: no se marca como rebajado
    cantidad,
    porPeso: false,
    fueraCatalogo: true,
  };
}

/** El renglón fuera de catálogo con ese código escaneado, si ya está en el carrito (para sumarle uno). */
export const buscarEscaneado = (carrito, codigo) =>
  codigo ? carrito.find((p) => p.fueraCatalogo && p.codigoEscaneado === codigo) : undefined;

/** Código que se manda al servidor: el del catálogo, o el escaneado de un artículo fuera de catálogo. */
export const codigoParaServidor = (p) => (p.fueraCatalogo ? p.codigoEscaneado ?? null : p.codigo ?? null);
