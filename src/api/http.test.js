import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const URL_PRUEBA = "https://api.prueba/api/productos";
const sesionValida = () => ({
  token: "token-valido",
  usuario: "admin",
  vence: new Date(Date.now() + 3_600_000).toISOString(),
});

// http.js usa window y localStorage: se simulan para correr en Node
function prepararNavegador() {
  const datos = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => datos.set(k, String(v)),
    removeItem: (k) => datos.delete(k),
  });
  vi.stubGlobal("window", new EventTarget());
}

const respuesta = (status, cuerpo = "") => new Response(cuerpo, { status });

let http;
beforeEach(async () => {
  prepararNavegador();
  vi.resetModules();
  http = await import("./http");
});
afterEach(() => vi.unstubAllGlobals());

describe("apiFetch", () => {
  it("sin sesión no manda Authorization", async () => {
    const fetchEspia = vi.fn(async () => respuesta(200));
    vi.stubGlobal("fetch", fetchEspia);

    await http.apiFetch(URL_PRUEBA);

    const headers = fetchEspia.mock.calls[0][1].headers;
    expect(headers.has("Authorization")).toBe(false);
  });

  it("con sesión manda el token", async () => {
    localStorage.setItem("pos-sesion", JSON.stringify(sesionValida()));
    const fetchEspia = vi.fn(async () => respuesta(200));
    vi.stubGlobal("fetch", fetchEspia);

    await http.apiFetch(URL_PRUEBA, { method: "DELETE" });

    expect(fetchEspia.mock.calls[0][1].headers.get("Authorization")).toBe("Bearer token-valido");
  });

  it("ignora una sesión vencida", () => {
    localStorage.setItem("pos-sesion", JSON.stringify({ ...sesionValida(), vence: "2000-01-01T00:00:00Z" }));
    expect(http.leerSesion()).toBeNull();
  });

  it("un cambio sin sesión pide login y devuelve un mensaje claro", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => respuesta(401)));
    const pedidoDeLogin = vi.fn();
    window.addEventListener(http.EVENTO_AUTH_REQUERIDA, pedidoDeLogin);

    const res = await http.apiFetch(URL_PRUEBA, { method: "POST", body: "{}" });

    expect(res.status).toBe(401);
    expect(await res.text()).toMatch(/solo lectura/);
    expect(pedidoDeLogin).toHaveBeenCalledOnce();
  });

  it("con un token rechazado cierra la sesión y repite el pedido sin token", async () => {
    localStorage.setItem("pos-sesion", JSON.stringify(sesionValida()));
    const fetchEspia = vi.fn().mockResolvedValueOnce(respuesta(401)).mockResolvedValueOnce(respuesta(200, "[]"));
    vi.stubGlobal("fetch", fetchEspia);
    const pedidoDeLogin = vi.fn();
    window.addEventListener(http.EVENTO_AUTH_REQUERIDA, pedidoDeLogin);

    const res = await http.apiFetch(URL_PRUEBA);

    expect(res.status).toBe(200);
    expect(fetchEspia).toHaveBeenCalledTimes(2);
    expect(fetchEspia.mock.calls[1][1].headers.has("Authorization")).toBe(false);
    expect(http.leerSesion()).toBeNull();
    // Era una consulta pública: no hace falta molestar con el login
    expect(pedidoDeLogin).not.toHaveBeenCalled();
  });
});

describe("login", () => {
  it("guarda la sesión cuando el backend acepta", async () => {
    const vence = new Date(Date.now() + 3_600_000).toISOString();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => respuesta(200, JSON.stringify({ token: "nuevo", usuario: "admin", vence }))),
    );

    await http.login("admin", "secreta");

    expect(http.leerSesion()).toEqual({ token: "nuevo", usuario: "admin", vence });
  });

  it("muestra el error del backend y no guarda nada", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => respuesta(401, JSON.stringify({ error: "Usuario o contraseña incorrectos" }))),
    );

    await expect(http.login("admin", "mal")).rejects.toThrow("Usuario o contraseña incorrectos");
    expect(http.leerSesion()).toBeNull();
  });
});
