import { beforeEach, describe, expect, it } from "vitest";
import { SECCIONES, seccionesPara } from "./manual";
import { ayudaParaIA, buscarSecciones, disponiblePara, seccionPorId } from "./buscar";
import { PASOS_ADMIN, PASOS_CAJA, estadoPasos, guardarAvance, leerAvance, pasosPara } from "./primerosPasos";

// Los tests corren sin navegador: localStorage mínimo en memoria y eventos sin efecto
const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
  setItem: (k, v) => memoria.set(k, String(v)),
  removeItem: (k) => memoria.delete(k),
  clear: () => memoria.clear(),
};
globalThis.window ??= { dispatchEvent: () => true };

const admin = { usuario: "duena", rol: "ADMIN", permisos: {} };
const cajero = {
  usuario: "juan",
  rol: "CAJERO",
  permisos: { VENTA_ANULAR: { estado: "AUTORIZACION" }, PRODUCTO_EDITAR: { estado: "NO" } },
};
const encargada = {
  usuario: "marta",
  rol: "ENCARGADO",
  permisos: { PRODUCTO_EDITAR: { estado: "PERMITIDO" }, VENTAS_VER: { estado: "PERMITIDO" } },
};

const RUTAS = ["/", "/edicion", "/historial", "/fiado", "/import", "/stock"];
const PANELES = ["usuarios", "permisos", "negocio", "atajos"];
const MODOS = ["cargar", "precios", "excel"];

describe("manual", () => {
  it("cada sección tiene id único, título, texto y palabras clave", () => {
    const ids = SECCIONES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SECCIONES) {
      expect(s.titulo, s.id).toBeTruthy();
      expect(s.texto.length, s.id).toBeGreaterThan(40);
      expect(s.claves, s.id).toBeTruthy();
    }
  });

  it("los destinos llevan a pestañas, modos y paneles que existen", () => {
    for (const s of [...SECCIONES, ...PASOS_ADMIN, ...PASOS_CAJA]) {
      if (!s.destino) continue;
      if (s.destino.ruta !== undefined) expect(RUTAS, s.id).toContain(s.destino.ruta);
      else expect(PANELES, s.id).toContain(s.destino.panel);
      if (s.destino.modo) expect(MODOS, s.id).toContain(s.destino.modo);
    }
  });

  it("cada rol ve lo que le sirve", () => {
    const de = (sesion) => seccionesPara(sesion).map((s) => s.id);
    expect(de(admin)).toHaveLength(SECCIONES.length);
    expect(de(null)).toHaveLength(SECCIONES.length);
    expect(de(cajero)).toEqual(expect.arrayContaining(["caja", "vender", "fiado", "anular", "autorizacion"]));
    expect(de(cajero)).not.toEqual(expect.arrayContaining(["usuarios"]));
    expect(de(cajero)).not.toContain("permisos");
    expect(de(cajero)).not.toContain("fondo-caja");
    expect(de(cajero)).not.toContain("conciliacion");
    expect(de(cajero)).not.toContain("lista-excel");
    expect(de(encargada)).toContain("lista-excel");
    expect(de(encargada)).toContain("historial");
    expect(de(encargada)).not.toContain("usuarios");
  });
});

describe("buscarSecciones", () => {
  const primera = (pregunta, sesion = admin) => buscarSecciones(pregunta, sesion)[0]?.id;

  it("encuentra la sección aunque se pregunte con otras palabras", () => {
    expect(primera("¿Cómo cierro la caja?")).toBe("caja");
    expect(primera("quiero cargar el excel del proveedor")).toBe("lista-excel");
    expect(primera("como le fio a un cliente")).toBe("fiado");
    expect(primera("el cliente devolvió un producto")).toBe("anular");
    expect(primera("se vende por kilo el queso")).toBe("por-peso");
    expect(primera("no encuentro el producto, no está cargado")).toBe("sin-cargar");
    expect(primera("cómo creo un usuario para el cajero")).toBe("usuarios");
    expect(primera("explicame la app de punta a punta")).toBe("dia");
    expect(primera("no imprime el ticket")).toBe("problemas");
    // Otra forma del verbo: alcanza con que esté entre las 3 que recibe el chat
    expect(buscarSecciones("no me imprimió el ticket, ¿qué hago?", admin).map((s) => s.id)).toContain("problemas");
    expect(primera("¿cómo cierro la caja?")).toBe("caja");
    expect(primera("olvidé la contraseña")).toBe("problemas");
    expect(primera("quiero poner el modo oscuro")).toBe("colores");
    expect(primera("el posnet no coincide con lo que vendí con tarjeta")).toBe("conciliacion");
    expect(primera("cómo fijo el fondo de caja")).toBe("fondo-caja");
    expect(primera("dónde están las copias de seguridad")).toBe("copias");
  });

  it("sin palabras útiles o sin coincidencias, nada", () => {
    expect(buscarSecciones("¿cómo hago?", admin)).toEqual([]);
    expect(buscarSecciones("xilofón zeppelin", admin)).toEqual([]);
  });

  it("marca si la sección le sirve a quien pregunta", () => {
    const [usuarios] = buscarSecciones("crear usuario", cajero);
    expect(usuarios.id).toBe("usuarios");
    expect(usuarios.disponible).toBe(false);
    expect(buscarSecciones("crear usuario", admin)[0].disponible).toBe(true);
    expect(disponiblePara(seccionPorId("usuarios"), null)).toBe(true);
  });
});

describe("ayudaParaIA", () => {
  it("dice quién pregunta y manda solo las secciones relacionadas", () => {
    const texto = ayudaParaIA("¿cómo cierro la caja?", cajero);
    expect(texto).toContain("juan (Cajero)");
    expect(texto).toContain("[caja] Abrir y cerrar la caja");
    expect(texto).toContain("a ciegas");
    expect(texto).not.toContain("[lista-excel]");
    expect(texto).toContain("ÍNDICE DEL MANUAL: sesion: Entrar con tu usuario");
  });

  it("avisa cuando el usuario no tiene permiso para eso", () => {
    expect(ayudaParaIA("crear un usuario", cajero)).toContain("[usuarios] Usuarios y roles (ESTE USUARIO NO TIENE PERMISO");
    expect(ayudaParaIA("crear un usuario", admin)).not.toContain("NO TIENE PERMISO");
  });

  it("sin sesión lo aclara", () => {
    expect(ayudaParaIA("vender", null)).toContain("sin sesión iniciada");
  });
});

describe("primeros pasos", () => {
  beforeEach(() => localStorage.clear());

  it("el administrador y la caja tienen pasos distintos", () => {
    expect(pasosPara(admin)).toBe(PASOS_ADMIN);
    expect(pasosPara(cajero)).toBe(PASOS_CAJA);
    expect(pasosPara(encargada)).toBe(PASOS_CAJA);
    expect(pasosPara(null)).toBe(PASOS_ADMIN); // en la demo se ve cómo arranca el negocio
  });

  it("un paso está hecho si se tildó o si la app lo detectó", () => {
    const e = estadoPasos(admin, { hechos: ["permisos"], oculto: false }, { negocio: true, productos: false });
    expect(e.pasos.filter((p) => p.hecho).map((p) => p.id)).toEqual(["negocio", "permisos"]);
    expect(e.pasos.find((p) => p.id === "negocio").automatico).toBe(true);
    expect([e.hechos, e.total, e.completo]).toEqual([2, PASOS_ADMIN.length, false]);
  });

  it("todo hecho es completo", () => {
    const e = estadoPasos(cajero, { hechos: ["vender", "cerrar"], oculto: false }, { caja: true });
    expect(e.completo).toBe(true);
  });

  it("el avance se guarda por usuario", () => {
    guardarAvance(cajero, { hechos: ["vender"], oculto: true });
    expect(leerAvance(cajero)).toEqual({ hechos: ["vender"], oculto: true });
    expect(leerAvance(encargada)).toEqual({ hechos: [], oculto: false });
  });
});
