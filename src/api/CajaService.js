import { API_ROOT, apiFetch } from "./http";
import { leerError } from "./control";

// Caja por turnos. "actual" es la caja del usuario con la sesión iniciada.
const BASE = `${API_ROOT}/turnos`;

async function pedir(url, opciones = {}, porDefecto = "No se pudo completar la operación") {
  const res = await apiFetch(url, {
    ...opciones,
    headers: opciones.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok) throw await leerError(res, porDefecto);
  return res.status === 204 ? null : res.json();
}

/** Caja abierta del usuario con su resumen, o null si no tiene una abierta. */
export const getCajaActual = () => pedir(`${BASE}/actual`, {}, "No se pudo leer la caja");

export const abrirCaja = (monto) =>
  pedir(BASE, { method: "POST", body: JSON.stringify({ monto }) }, "No se pudo abrir la caja");

/** tipo: "RETIRO" | "INGRESO". Un cajero necesita la autorización de un administrador para retirar. */
export const movimientoCaja = (tipo, monto, nota = "", autorizacion = null) =>
  pedir(
    `${BASE}/actual/movimientos`,
    { method: "POST", body: JSON.stringify({ tipo, monto, nota, autorizacion }) },
    "No se pudo registrar el movimiento",
  );

export const cerrarCaja = (monto, nota = "") =>
  pedir(`${BASE}/actual/cierre`, { method: "POST", body: JSON.stringify({ monto, nota }) }, "No se pudo cerrar la caja");

// ----- Solo administradores -----

export const getCajas = (desde, hasta) => {
  const params = new URLSearchParams();
  if (desde) params.set("desde", desde);
  if (hasta) params.set("hasta", hasta);
  return pedir(`${BASE}?${params}`, {}, "No se pudieron cargar las cajas");
};

export const cerrarCajaDe = (id, monto, nota = "") =>
  pedir(`${BASE}/${id}/cierre`, { method: "POST", body: JSON.stringify({ monto, nota }) }, "No se pudo cerrar la caja");

/** Fondo de caja: el efectivo con el que empieza cada turno. null = no se usa. */
export const getFondoCaja = async () => (await pedir(`${BASE}/fondo`, {}, "No se pudo leer el fondo de caja")).fondo;

export const guardarFondoCaja = async (fondo) =>
  (await pedir(`${BASE}/fondo`, { method: "PUT", body: JSON.stringify({ fondo }) }, "No se pudo guardar el fondo de caja")).fondo;
