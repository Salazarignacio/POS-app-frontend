import { apiFetch } from "./http";
import { leerError } from "./control";
// Clientes con cuenta corriente (fiado). La URL se deriva de la de productos
// (.../api/productos -> .../api/clientes), así no hace falta tocar el .env.
const BASE =
  import.meta.env.VITE_API_URL_CLIENTES ||
  (import.meta.env.VITE_API_URL || "").replace(/\/productos\/?$/, "/clientes");

async function pedir(url, opciones = {}, porDefecto = "No se pudo completar la operación") {
  const res = await apiFetch(url, {
    ...opciones,
    headers: opciones.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok) throw await leerError(res, porDefecto);
  return res.status === 204 ? null : res.json();
}

export const getClientes = () => pedir(BASE, {}, "No se pudieron cargar los clientes");

/**
 * Un cajero necesita la autorización de un administrador para crear un cliente (ver conAutorizacion).
 * El límite de crédito (null = sin límite) solo lo puede fijar un administrador.
 */
export const crearCliente = (nombre, telefono = "", { autorizacion = null, limite = null } = {}) =>
  pedir(
    BASE,
    { method: "POST", body: JSON.stringify({ nombre, telefono, autorizacion, limite }) },
    "No se pudo crear el cliente",
  );

export const actualizarCliente = (id, nombre, telefono = "", limite = null) =>
  pedir(
    `${BASE}/${id}`,
    { method: "PUT", body: JSON.stringify({ nombre, telefono, limite }) },
    "No se pudo guardar el cliente",
  );

export const eliminarCliente = (id) => pedir(`${BASE}/${id}`, { method: "DELETE" }, "No se pudo borrar el cliente");

export const getMovimientos = (id) => pedir(`${BASE}/${id}/movimientos`, {}, "No se pudo cargar la cuenta");

/** Si quien cobra tiene la caja abierta, el pago suma a su caja (si fue en efectivo, al efectivo). */
export const registrarPago = (id, monto, nota = "", medioPago = "EFECTIVO") =>
  pedir(`${BASE}/${id}/pagos`, { method: "POST", body: JSON.stringify({ monto, nota, medioPago }) }, "No se pudo registrar el pago");
