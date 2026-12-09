// Cliente HTTP de la app: agrega el token de sesión a los pedidos al backend.
//
// La API es una demo pública de solo lectura: cualquiera puede consultar,
// pero crear, editar, borrar o vender pide iniciar sesión. Si el backend
// responde 401, se avisa con el evento "auth:requerida" y la app abre el login.

// VITE_API_URL apunta a .../api/productos; la raíz de la API es .../api
export const API_ROOT = (import.meta.env.VITE_API_URL || "").replace(/\/productos\/?$/, "");

const CLAVE = "pos-sesion";
const EVENTO_SESION = "auth:sesion";
export const EVENTO_AUTH_REQUERIDA = "auth:requerida";

export function leerSesion() {
  try {
    const sesion = JSON.parse(localStorage.getItem(CLAVE));
    if (sesion?.token && new Date(sesion.vence) > new Date()) return sesion;
  } catch {
    /* sesión guardada inválida: se trata como sin sesión */
  }
  return null;
}

function guardarSesion(sesion) {
  if (sesion) localStorage.setItem(CLAVE, JSON.stringify(sesion));
  else localStorage.removeItem(CLAVE);
  window.dispatchEvent(new Event(EVENTO_SESION));
}

export function alCambiarSesion(callback) {
  window.addEventListener(EVENTO_SESION, callback);
  return () => window.removeEventListener(EVENTO_SESION, callback);
}

export async function login(usuario, contrasena) {
  const res = await fetch(`${API_ROOT}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario, contrasena }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "No se pudo iniciar sesión");
  guardarSesion({ token: data.token, usuario: data.usuario, rol: data.rol, permisos: data.permisos, vence: data.vence });
  return data;
}

/**
 * Roles: ADMIN puede todo; ENCARGADO y CAJERO, lo que el administrador les habilite en "Permisos".
 * Cada acción está PERMITIDO, AUTORIZACION (hace falta que un administrador o encargado autorice en la caja)
 * o NO. Esto solo decide qué muestra la app: los permisos los controla el servidor en cada pedido.
 * Una sesión sin rol o sin permisos (guardada con una versión vieja) no habilita nada hasta refrescarlos.
 */
export const esAdmin = (sesion) => !!sesion && sesion.rol === "ADMIN";

export const NOMBRES_ROL = { ADMIN: "Administrador", ENCARGADO: "Encargado", CAJERO: "Cajero" };

/** "PERMITIDO", "AUTORIZACION" o "NO". */
export function estadoPermiso(sesion, accion) {
  if (!sesion) return "NO";
  if (sesion.rol === "ADMIN") return "PERMITIDO";
  return sesion.permisos?.[accion]?.estado ?? "NO";
}

/** Lo puede hacer sin pedir nada (para pantallas y tareas de oficina). */
export const permitido = (sesion, accion) => estadoPermiso(sesion, accion) === "PERMITIDO";

/** Lo puede hacer, aunque sea con autorización (para mostrar el botón). */
export const puede = (sesion, accion) => estadoPermiso(sesion, accion) !== "NO";

let ultimoRefresco = 0;

/**
 * Vuelve a leer el rol y los permisos de la sesión: el administrador puede cambiarlos con la app abierta.
 * Usa fetch directo (no apiFetch) para no entrar en un ciclo si responde 403.
 */
export async function refrescarPermisos({ forzar = false } = {}) {
  const sesion = leerSesion();
  if (!sesion) return;
  if (!forzar && Date.now() - ultimoRefresco < 30_000) return;
  ultimoRefresco = Date.now();
  try {
    const res = await fetch(`${API_ROOT}/permisos/mios`, { headers: { Authorization: `Bearer ${sesion.token}` } });
    if (!res.ok) return;
    const { rol, permisos } = await res.json();
    const actual = leerSesion();
    if (actual?.token !== sesion.token) return;
    if (actual.rol === rol && JSON.stringify(actual.permisos) === JSON.stringify(permisos)) return;
    guardarSesion({ ...actual, rol, permisos });
  } catch {
    /* sin conexión: se usan los permisos que había */
  }
}

export function logout() {
  guardarSesion(null);
}

/** Igual que fetch, pero con el token de sesión si hay uno. */
export async function apiFetch(url, opciones = {}) {
  const sesion = leerSesion();
  const headers = new Headers(opciones.headers);
  if (sesion) headers.set("Authorization", `Bearer ${sesion.token}`);

  let res = await fetch(url, { ...opciones, headers });

  if (res.status === 401 && sesion) {
    // El token venció o el servidor se reinició con otra clave: se cierra la sesión
    // y se repite sin token (las consultas y la IA son públicas)
    guardarSesion(null);
    headers.delete("Authorization");
    res = await fetch(url, { ...opciones, headers });
  }

  if (res.status === 401) {
    window.dispatchEvent(new Event(EVENTO_AUTH_REQUERIDA));
    // Mensaje claro para los toasts de error que ya muestra la app
    return new Response("Esta es una demo de solo lectura: iniciá sesión para hacer cambios.", {
      status: 401,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  if (res.status === 403) {
    // Puede que el administrador le haya cambiado los permisos: se actualizan para no mostrar lo que no puede
    refrescarPermisos({ forzar: true });
    let mensaje = "";
    try {
      mensaje = JSON.parse(await res.text()).error || "";
    } catch {
      /* el 403 no trae un mensaje propio */
    }
    if (!mensaje || mensaje === "No tenés permiso para hacer esto.") {
      mensaje = "Tu usuario no tiene permiso para hacer esto. Pedíselo a un administrador.";
    }
    return new Response(mensaje, {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return res;
}
