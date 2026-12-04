import { API_ROOT, apiFetch } from "./http";
import { leerError } from "./control";

// Nombre, dirección y teléfono del negocio: se imprimen en el ticket y en las etiquetas.
// Se guardan en el navegador para imprimir al instante, aunque el servidor tarde en responder.

export const NOMBRE_POR_DEFECTO = "Mi negocio";
const CLAVE = "negocio";
const EVENTO = "negocio:cambio";

/** Datos con lo mínimo asegurado: siempre hay un nombre. Incluye los fiscales (factura electrónica). */
export function normalizarNegocio(datos) {
  const texto = (v) => (typeof v === "string" && v.trim() ? v.trim() : "");
  const punto = Number(datos?.puntoVenta);
  return {
    nombre: texto(datos?.nombre) || NOMBRE_POR_DEFECTO,
    direccion: texto(datos?.direccion),
    telefono: texto(datos?.telefono),
    facturacion: datos?.facturacion === true,
    razonSocial: texto(datos?.razonSocial),
    cuit: texto(datos?.cuit),
    condicionIva: texto(datos?.condicionIva),
    ingresosBrutos: texto(datos?.ingresosBrutos),
    inicioActividades: texto(datos?.inicioActividades),
    puntoVenta: Number.isInteger(punto) && punto > 0 ? punto : null,
  };
}

/** Lo último que se supo del negocio (guardado en el navegador). */
export function leerNegocioGuardado() {
  try {
    return normalizarNegocio(JSON.parse(localStorage.getItem(CLAVE)));
  } catch {
    return normalizarNegocio(null);
  }
}

function recordar(datos) {
  const negocio = normalizarNegocio(datos);
  localStorage.setItem(CLAVE, JSON.stringify(negocio));
  window.dispatchEvent(new Event(EVENTO));
  return negocio;
}

/** Avisa cuando cambian los datos del negocio. Devuelve la función para dejar de escuchar. */
export function alCambiarNegocio(callback) {
  window.addEventListener(EVENTO, callback);
  return () => window.removeEventListener(EVENTO, callback);
}

/** Pide los datos al servidor y los recuerda. Si falla, quedan los que ya había. */
export async function cargarNegocio() {
  const res = await apiFetch(`${API_ROOT}/negocio`);
  if (!res.ok) throw await leerError(res, "No se pudieron leer los datos del negocio");
  return recordar(await res.json());
}

/** Guarda los datos (solo un administrador). */
export async function guardarNegocio(datos) {
  const res = await apiFetch(`${API_ROOT}/negocio`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
  });
  if (!res.ok) throw await leerError(res, "No se pudieron guardar los datos del negocio");
  return recordar(await res.json());
}
