import { apiFetch } from "./http";
const BASE_URL = import.meta.env.VITE_API_URL;

/** Sin opciones, los últimos 20 productos cargados; con { completo: true }, todo el catálogo. */
export async function getAll({ completo = false } = {}) {
  const res = await apiFetch(BASE_URL + "/all" + (completo ? "?completo=true" : ""));
  if (!res.ok) {
    throw new Error("Error al obtener productos");
  }
  return res.json();
}
export async function getById(id) {
  const res = await apiFetch(BASE_URL + `/${id}`);
  if (!res.ok) {
    throw new Error("Error al encontrar id " + id);
  }
  return res.json();
}
export async function create(product) {
  const res = await apiFetch(BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(product),
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || "Error al crear producto");
  }
  return await res.json();
}
export async function destroy(id) {
  const res = await apiFetch(BASE_URL + `/${id}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error("No se pudo eliminar archivo");
  }
}
export async function update(id, product) {
  const res = await apiFetch(BASE_URL + `/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(product),
  });

  return res;
}

export async function getByCode(code) {
  try {
    const res = await apiFetch(BASE_URL + `/codigo/${code}`);
    if (res.status === 404) {
      return []; // 👈 Siempre retornar array vacío si no hay resultados
    }

    if (!res.ok) {
      throw new Error("Error inesperado al buscar producto");
    }

    const data = await res.json();
    // 💡 IMPORTANTE: Si el backend devuelve un objeto (un solo resultado) lo metemos en un array.
    // Si ya es un array, lo dejamos como está.
    return Array.isArray(data) ? data : [data];
  } catch (err) {
    console.error("Error en getByCode:", err);
    return []; // En caso de error, retornamos array vacío para no romper el front
  }
}

export async function filterProducts({ articulo, categoria, codigo, proveedorId } = {}) {
  try {
    const params = new URLSearchParams();
    if (articulo) params.append("articulo", articulo);
    if (categoria) params.append("categoria", categoria);
    if (codigo) params.append("codigo", codigo);
    if (proveedorId) params.append("proveedorId", proveedorId);

    const res = await apiFetch(`${BASE_URL}/filtrar?${params.toString()}`);
    if (!res.ok) {
      throw new Error("Error al filtrar productos");
    }
    return await res.json();
  } catch (err) {
    console.error("Error en filterProducts:", err);
    return [];
  }
}


/**
 * Carga la lista de un proveedor: crea los que no existen y a los existentes les cambia solo el precio.
 * Todo o nada. Devuelve { creados, actualizados, sinCambios }; si falla, el Error trae el mensaje del servidor.
 */
export async function importarProductos({ proveedorId, productos }) {
  const res = await apiFetch(BASE_URL + "/importar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ proveedorId: proveedorId || null, productos }),
  });
  const datos = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(datos?.error || datos?.mensaje || "No se pudieron guardar los productos");
  }
  return datos;
}
