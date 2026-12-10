// Guía de primeros pasos: una lista corta según el rol. Algunos pasos se tildan solos (la app ve que ya están
// hechos) y los demás a mano. El avance se guarda en este dispositivo, por usuario.
import { esAdmin } from "../api/http";

export const PASOS_ADMIN = [
  { id: "negocio", texto: "Cargá los datos del negocio", detalle: "Nombre, dirección y teléfono para el ticket.", destino: { panel: "negocio" }, auto: "negocio" },
  { id: "usuarios", texto: "Creá un usuario para cada cajero", detalle: "Así cada venta queda a nombre de quien la hizo.", destino: { panel: "usuarios" }, auto: "usuarios" },
  { id: "permisos", texto: "Revisá qué puede hacer cada rol", detalle: "Qué necesita autorización y qué no.", destino: { panel: "permisos" } },
  { id: "fondo", texto: "Fijá el fondo de caja", detalle: "El cambio que queda en el cajón: en Historial (F3) → Cajas.", destino: { ruta: "/historial" } },
  { id: "productos", texto: "Cargá tus productos", detalle: "Lo más rápido: el Excel del proveedor en IA Carga.", destino: { ruta: "/import", modo: "excel" }, auto: "productos" },
  { id: "venta", texto: "Abrí la caja y hacé una venta de prueba", detalle: "En Ventas (F1): buscá un producto y cobralo con F9.", destino: { ruta: "/" }, auto: "venta" },
];

export const PASOS_CAJA = [
  { id: "abrir", texto: "Abrí tu caja", detalle: "Al cobrar la primera venta te pide el efectivo inicial.", destino: { ruta: "/" }, auto: "caja" },
  { id: "vender", texto: "Vendé y cobrá con F9", detalle: "Buscá o escaneá el producto, Enter, y F9 para cobrar.", destino: { ruta: "/" } },
  { id: "cerrar", texto: "Cerrá la caja al terminar", detalle: "Desde la barra de caja, arriba del ticket: contá el efectivo.", destino: { ruta: "/" } },
];

// Sin sesión (demo) se muestran los del administrador: es lo que hace quien instala la app
export const pasosPara = (sesion) => (!sesion || esAdmin(sesion) ? PASOS_ADMIN : PASOS_CAJA);

export const claveAvance = (sesion) => `primerosPasos:${sesion?.usuario ?? ""}`;
const clave = claveAvance;

/** El avance guardado (texto de localStorage) como { hechos: [ids tildados], oculto }. */
export function parsearAvance(crudo) {
  try {
    const a = JSON.parse(crudo);
    return { hechos: Array.isArray(a?.hechos) ? a.hechos : [], oculto: !!a?.oculto };
  } catch {
    return { hechos: [], oculto: false };
  }
}

/** { hechos: [ids tildados a mano], oculto } */
export function leerAvance(sesion) {
  return parsearAvance(localStorage.getItem(clave(sesion)));
}

export const EVENTO_AVANCE = "primerosPasos:cambio";

export function guardarAvance(sesion, avance) {
  localStorage.setItem(clave(sesion), JSON.stringify(avance));
  window.dispatchEvent(new Event(EVENTO_AVANCE));
}

/**
 * Estado de cada paso: hecho si se tildó a mano o si la detección automática dice que ya está.
 * detectado: { negocio, usuarios, productos, venta, caja } (true/false; lo que falte cuenta como no hecho).
 */
export function estadoPasos(sesion, avance, detectado = {}) {
  const pasos = pasosPara(sesion).map((p) => ({
    ...p,
    hecho: avance.hechos.includes(p.id) || (!!p.auto && !!detectado[p.auto]),
    automatico: !!p.auto && !!detectado[p.auto],
  }));
  const hechos = pasos.filter((p) => p.hecho).length;
  return { pasos, hechos, total: pasos.length, completo: hechos === pasos.length };
}
