import { API_ROOT, apiFetch } from "./http";
import { leerError } from "./control";
import { leerMonto } from "./medios";

// Permisos de cajeros y encargados. Solo un administrador puede verlos y cambiarlos.
const BASE = `${API_ROOT}/permisos`;

async function pedir(opciones = {}, porDefecto = "No se pudo completar la operación") {
  const res = await apiFetch(BASE, {
    ...opciones,
    headers: opciones.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok) throw await leerError(res, porDefecto);
  return res.json();
}

/** Cada acción con { accion, grupo, descripcion, admiteAutorizacion, tope, CAJERO: {...}, ENCARGADO: {...} }. */
export const getPermisos = () => pedir({}, "No se pudieron cargar los permisos");

/** cambios: [{ rol, accion, estado, tope }]. Devuelve la grilla nueva. */
export const guardarPermisos = (cambios) =>
  pedir({ method: "PUT", body: JSON.stringify(cambios) }, "No se pudieron guardar los permisos");

export const restablecerPermisos = () => pedir({ method: "DELETE" }, "No se pudieron restablecer los permisos");

/** Tope escrito en pantalla ("20.000", "" = sin límite) como número; NaN si no se entiende. */
const leerTope = (tope) => {
  if (tope == null || typeof tope === "number") return tope ?? null;
  return tope.trim() === "" ? null : leerMonto(tope);
};

/**
 * Las celdas que cambiaron respecto de la grilla guardada, listas para mandar.
 * Un tope que no se entiende queda como NaN: hay que avisar antes de guardar.
 */
export function cambiosDe(grilla, borrador) {
  const cambios = [];
  for (const fila of grilla) {
    for (const rol of ["CAJERO", "ENCARGADO"]) {
      const b = borrador[`${rol}:${fila.accion}`];
      if (!b) continue;
      const g = fila[rol];
      const topeB = b.estado === "PERMITIDO" && fila.tope ? leerTope(b.tope) : null;
      const topeG = g.estado === "PERMITIDO" && fila.tope ? (g.tope ?? null) : null;
      if (b.estado !== g.estado || topeB !== topeG) {
        cambios.push({ rol, accion: fila.accion, estado: b.estado, tope: topeB });
      }
    }
  }
  return cambios;
}
