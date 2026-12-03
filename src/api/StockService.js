import { API_ROOT, apiFetch } from "./http";
import { leerError } from "./control";

// Control de stock (solo administradores): entradas de mercadería, conteos y movimientos
const BASE = `${API_ROOT}/stock`;

async function pedir(url, opciones = {}, porDefecto) {
  const res = await apiFetch(url, {
    ...opciones,
    headers: opciones.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok) throw await leerError(res, porDefecto);
  return res.json();
}

/** renglones: [{ productoId, cantidad }] */
export const registrarEntrada = (nota, items) =>
  pedir(`${BASE}/entradas`, { method: "POST", body: JSON.stringify({ nota, items }) }, "No se pudo registrar la entrada");

/** renglones: [{ productoId, cantidad (lo contado) }]. Devuelve el conteo con faltantes y sobrantes. */
export const registrarConteo = (nota, items) =>
  pedir(`${BASE}/conteos`, { method: "POST", body: JSON.stringify({ nota, items }) }, "No se pudo registrar el conteo");

export const getConteos = (desde, hasta) =>
  pedir(`${BASE}/conteos?${new URLSearchParams({ desde, hasta })}`, {}, "No se pudieron cargar los conteos");

export const getConteo = (id) => pedir(`${BASE}/conteos/${id}`, {}, "No se pudo cargar el conteo");

export const getMovimientos = (desde, hasta, tipo = "") => {
  const params = new URLSearchParams({ desde, hasta });
  if (tipo) params.set("tipo", tipo);
  return pedir(`${BASE}/movimientos?${params}`, {}, "No se pudieron cargar los movimientos");
};
