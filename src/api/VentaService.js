import { apiFetch } from "./http";
import { leerError } from "./control";
import { codigoParaServidor } from "./fueraCatalogo";
// URL de ventas: se puede definir aparte; si no, se deriva de la de productos
// (.../api/productos -> .../api/ventas), así no hace falta tocar el .env.
const BASE_URL_VENTAS =
  import.meta.env.VITE_API_URL_VENTAS ||
  (import.meta.env.VITE_API_URL || "").replace(/\/productos\/?$/, "/ventas");

// Código que manda el backend cuando se intenta vender sin la caja abierta
export const CAJA_CERRADA = "CAJA_CERRADA";

/**
 * Registra una venta y descuenta el stock en el backend (todo junto).
 * @param carrito  productos del carrito (con precio y cantidad de esta venta)
 * @param descuento importe descontado en pesos
 * @param clienteId si es una venta fiada, el cliente al que se le anota
 * @param medioPago EFECTIVO, DEBITO, CREDITO, TRANSFERENCIA o QR (las fiadas quedan como FIADO)
 * @param extra { anulaciones, autorizacion, factura, operacion }: lo que se sacó del carrito; si hizo falta, la autorización
 *              de un administrador (precio rebajado o descuento); qué comprobante hacer (ver datosFactura); y el
 *              número de operación o cupón de un pago con tarjeta, QR o transferencia (para conciliar)
 */
export async function registrarVenta(carrito, descuento = 0, clienteId = null, medioPago = null, extra = {}) {
  const venta = {
    descuento,
    clienteId,
    medioPago,
    anulaciones: extra.anulaciones ?? [],
    autorizacion: extra.autorizacion ?? null,
    factura: extra.factura ?? null,
    operacion: extra.operacion || null,
    items: carrito.map((p) => ({
      productoId: p.id ?? null,
      codigo: codigoParaServidor(p),
      articulo: p.articulo,
      precioUnitario: Number(p.precio) || 0,
      cantidad: Number(p.cantidad) || 0,
    })),
  };
  const res = await apiFetch(BASE_URL_VENTAS, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(venta),
  });
  if (!res.ok) throw await leerError(res, "No se pudo registrar la venta");
  return res.json();
}

/** Ventas entre dos fechas "AAAA-MM-DD" (ambas incluidas), de la más nueva a la más vieja. */
export async function getVentas(desde, hasta) {
  const params = new URLSearchParams();
  if (desde) params.set("desde", desde);
  if (hasta) params.set("hasta", hasta);
  const res = await apiFetch(`${BASE_URL_VENTAS}?${params}`);
  if (!res.ok) throw await leerError(res, "No se pudieron cargar las ventas");
  return res.json();
}
