import { API_ROOT, apiFetch } from "./http";

// Usuarios por cajero. Solo un administrador puede verlos y manejarlos.
const BASE = `${API_ROOT}/usuarios`;

async function pedir(url, opciones = {}, porDefecto = "No se pudo completar la operación") {
  const res = await apiFetch(url, {
    ...opciones,
    headers: opciones.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok) {
    const texto = await res.text().catch(() => "");
    throw new Error(texto && texto.length < 300 ? texto : porDefecto);
  }
  return res.json();
}

export const getUsuarios = () => pedir(BASE, {}, "No se pudieron cargar los usuarios");

export const crearUsuario = (nombre, contrasena, rol = "CAJERO") =>
  pedir(BASE, { method: "POST", body: JSON.stringify({ nombre, contrasena, rol }) }, "No se pudo crear el usuario");

/** cambios: { rol?, activo?, contrasena? } */
export const actualizarUsuario = (id, cambios) =>
  pedir(`${BASE}/${id}`, { method: "PUT", body: JSON.stringify(cambios) }, "No se pudo guardar el usuario");
