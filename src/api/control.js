import { API_ROOT, apiFetch } from "./http";

/**
 * Controles contra robos en la caja.
 *
 * - Autorización: cuando un cajero cobra por debajo del precio de lista, aplica un descuento o retira efectivo,
 *   el servidor responde AUTORIZACION_REQUERIDA y un administrador escribe su usuario y contraseña en la caja.
 * - Anulaciones: lo que estuvo en el carrito y no se cobró (productos sacados, cantidades bajadas o el carrito
 *   cancelado) se manda al servidor a nombre del cajero.
 */

// Código que manda el backend cuando falta la autorización de un administrador
export const AUTORIZACION_REQUERIDA = "AUTORIZACION_REQUERIDA";

/** Lee el error de la API ({ error, codigo } o texto) y lo devuelve como Error con status y codigo. */
export async function leerError(res, porDefecto) {
  const texto = await res.text().catch(() => "");
  let mensaje = texto;
  let codigo = null;
  try {
    const json = JSON.parse(texto);
    mensaje = json.error || texto;
    codigo = json.codigo || null;
  } catch {
    /* el error vino como texto */
  }
  const error = new Error(mensaje && mensaje.length < 400 ? mensaje : porDefecto);
  error.status = res.status;
  error.codigo = codigo;
  return error;
}

/** Un administrador autoriza en la caja: devuelve { autorizacion, usuario }. No cambia la sesión del cajero. */
export async function autorizar(usuario, contrasena) {
  const res = await apiFetch(`${API_ROOT}/auth/autorizar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario, contrasena }),
  });
  if (res.status === 403) throw new Error("Solo un administrador puede autorizar");
  if (!res.ok) throw await leerError(res, "No se pudo autorizar");
  return res.json();
}

/**
 * Hace la operación; si el servidor pide la autorización de un administrador, la pide en pantalla
 * (pedirAutorizacion, del contexto de caja) y la repite con ella. operacion(autorizacion) devuelve una promesa.
 * Si nadie autoriza, se rechaza con Error("Sin autorización").
 */
export async function conAutorizacion(operacion, pedirAutorizacion) {
  try {
    return await operacion(null);
  } catch (error) {
    if (error.codigo !== AUTORIZACION_REQUERIDA) throw error;
    return operacion(await pedirAutorizacion(error.message));
  }
}

// ----- Anulaciones del carrito -----

const CLAVE_QUITADOS = "carritoQuitados";

/** Renglón de anulación a partir de un producto del carrito. */
const renglon = (p, cantidad) => ({
  productoId: p.id ?? null,
  codigo: p.codigo ?? null,
  articulo: p.articulo,
  cantidad,
  precioUnitario: Number(p.originalPrecio ?? p.precio) || 0,
});

export function leerQuitados() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_QUITADOS)) || [];
  } catch {
    return [];
  }
}

/** Anota un producto sacado del carrito entero (con la mayor cantidad que llegó a tener). */
export function anotarQuitado(producto) {
  const cantidad = Math.max(producto.maxCantidad ?? 0, producto.cantidad ?? 0);
  if (!(cantidad > 0)) return;
  localStorage.setItem(CLAVE_QUITADOS, JSON.stringify([...leerQuitados(), renglon(producto, cantidad)]));
}

export function limpiarQuitados() {
  localStorage.removeItem(CLAVE_QUITADOS);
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
