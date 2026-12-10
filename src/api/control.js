import { API_ROOT, apiFetch, leerSesion } from "./http";
import { codigoParaServidor } from "./fueraCatalogo";

/**
 * Controles contra robos en la caja.
 *
 * - Autorización: si los permisos del rol lo piden (descuentos, retiros, anulaciones, clientes de fiado...),
 *   el servidor responde AUTORIZACION_REQUERIDA y un administrador o encargado escribe su usuario y contraseña.
 * - Anulaciones: lo que estuvo en el carrito y no se cobró (productos sacados, cantidades bajadas o el carrito
 *   cancelado) se manda al servidor a nombre del cajero.
 */

// Código que manda el backend cuando falta la autorización de un administrador
export const AUTORIZACION_REQUERIDA = "AUTORIZACION_REQUERIDA";

/**
 * Lee el error de la API ({ error, codigo, motivo } o texto) y lo devuelve como Error con status y codigo.
 * motivo: en un AUTORIZACION_REQUERIDA, la operación exacta a autorizar (la autorización queda atada a ella).
 */
export async function leerError(res, porDefecto) {
  const texto = await res.text().catch(() => "");
  let mensaje = texto;
  let codigo = null;
  let motivo = null;
  try {
    const json = JSON.parse(texto);
    mensaje = json.error || texto;
    codigo = json.codigo || null;
    motivo = json.motivo || null;
  } catch {
    /* el error vino como texto */
  }
  const error = new Error(mensaje && mensaje.length < 400 ? mensaje : porDefecto);
  error.status = res.status;
  error.codigo = codigo;
  error.motivo = motivo;
  return error;
}

/**
 * Un administrador o encargado autoriza en la caja: devuelve { autorizacion, usuario }. No cambia la sesión
 * del cajero. La autorización sirve para una sola operación, la del motivo que mandó el servidor (y que se
 * le mostró a quien autoriza): no se puede usar para otra. Si el encargado no puede autorizar esa operación
 * en particular, el servidor lo dice al usarla y se vuelve a pedir.
 */
export async function autorizar(usuario, contrasena, motivo) {
  const res = await apiFetch(`${API_ROOT}/auth/autorizar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario, contrasena, motivo }),
  });
  if (res.status === 403) throw new Error("Solo un administrador o encargado puede autorizar");
  if (!res.ok) throw await leerError(res, "No se pudo autorizar");
  return res.json();
}

/**
 * Hace la operación; si el servidor pide autorización, la pide en pantalla (pedirAutorizacion, del contexto
 * de caja) y la repite con ella. operacion(autorizacion) devuelve una promesa. Cada autorización sirve una sola
 * vez: si quien autorizó no podía (por ejemplo, un encargado sin ese permiso), se vuelve a pedir, hasta 3 veces.
 * Si nadie autoriza, se rechaza con Error("Sin autorización").
 */
export async function conAutorizacion(operacion, pedirAutorizacion) {
  let autorizacion = null;
  for (let intento = 0; ; intento++) {
    try {
      return await operacion(autorizacion);
    } catch (error) {
      if (error.codigo !== AUTORIZACION_REQUERIDA || intento >= 3) throw error;
      autorizacion = await pedirAutorizacion(error.message, error.motivo);
    }
  }
}

// ----- Carrito de cada usuario -----

// El carrito y lo que se sacó de él se guardan aparte para cada usuario: si una cajera cierra sesión
// con una venta a medio cargar, la que entra después empieza con el carrito vacío, y la primera lo
// recupera al volver a entrar. Sin sesión (demo pública) se usa un carrito propio.
const usuarioActual = () => leerSesion()?.usuario ?? "";

const claveCarrito = (usuario) => `carrito:${usuario}`;
const claveQuitados = (usuario = usuarioActual()) => `carritoQuitados:${usuario}`;

// Versiones anteriores guardaban un único carrito para todos: se descarta para que nadie herede una venta ajena
if (typeof localStorage !== "undefined") {
  localStorage.removeItem("productos");
  localStorage.removeItem("carritoQuitados");
}

export function leerCarrito(usuario) {
  try {
    const carrito = JSON.parse(localStorage.getItem(claveCarrito(usuario)));
    return Array.isArray(carrito) ? carrito : [];
  } catch {
    return [];
  }
}

export function guardarCarrito(usuario, carrito) {
  if (carrito.length) localStorage.setItem(claveCarrito(usuario), JSON.stringify(carrito));
  else localStorage.removeItem(claveCarrito(usuario));
}

// ----- Anulaciones del carrito -----

/** Renglón de anulación a partir de un producto del carrito. */
const renglon = (p, cantidad) => ({
  productoId: p.id ?? null,
  codigo: codigoParaServidor(p),
  articulo: p.articulo,
  cantidad,
  precioUnitario: Number(p.originalPrecio ?? p.precio) || 0,
});

export function leerQuitados() {
  try {
    return JSON.parse(localStorage.getItem(claveQuitados())) || [];
  } catch {
    return [];
  }
}

/** Anota un producto sacado del carrito entero (con la mayor cantidad que llegó a tener). */
export function anotarQuitado(producto) {
  const cantidad = Math.max(producto.maxCantidad ?? 0, producto.cantidad ?? 0);
  if (!(cantidad > 0)) return;
  localStorage.setItem(claveQuitados(), JSON.stringify([...leerQuitados(), renglon(producto, cantidad)]));
}

export function limpiarQuitados() {
  localStorage.removeItem(claveQuitados());
}

/** Cada producto del carrito recuerda la mayor cantidad que tuvo: si después baja, la diferencia es una anulación. */
export const conMaximos = (carrito) =>
  carrito.map((p) =>
    (p.maxCantidad ?? 0) >= p.cantidad ? p : { ...p, maxCantidad: p.cantidad },
  );

/** Lo que estuvo en el carrito y no se va a cobrar: productos sacados y cantidades que se bajaron. */
export function anulacionesAlCobrar(carrito) {
  const bajadas = carrito
    .filter((p) => (p.maxCantidad ?? 0) > p.cantidad)
    .map((p) => renglon(p, p.maxCantidad - p.cantidad));
  return [...leerQuitados(), ...bajadas];
}

/** Carrito cancelado: todo lo que tuvo (lo sacado antes y lo que quedaba) se registra como cancelado. */
export async function registrarCancelacion(carrito) {
  const items = [...leerQuitados(), ...carrito.map((p) => renglon(p, Math.max(p.maxCantidad ?? 0, p.cantidad)))];
  if (items.length === 0) return;
  const res = await apiFetch(`${API_ROOT}/anulaciones`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
  if (!res.ok) throw await leerError(res, "No se pudo registrar la cancelación");
  limpiarQuitados();
}
