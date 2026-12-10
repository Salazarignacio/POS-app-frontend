import { API_ROOT, apiFetch } from "./http";
import { leerError } from "./control";

// Conciliación diaria de débito, crédito, QR y transferencias contra el posnet o la billetera
const BASE = `${API_ROOT}/conciliacion`;

/** Conciliación de un día ("AAAA-MM-DD"): { fecha, medios: [{ medio, sistema, cantidad, real, diferencia, ... }] }. */
export async function getConciliacion(fecha) {
  const res = await apiFetch(`${BASE}?${new URLSearchParams({ fecha })}`);
  if (!res.ok) throw await leerError(res, "No se pudo leer la conciliación");
  return res.json();
}

/** Lo que dice el posnet o la billetera para ese día y medio (solo administrador). null lo borra. */
export async function guardarReal(fecha, medio, montoReal) {
  const res = await apiFetch(BASE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fecha, medio, montoReal }),
  });
  if (!res.ok) throw await leerError(res, "No se pudo guardar");
  return res.json();
}
