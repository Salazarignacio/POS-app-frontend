import { API_ROOT, apiFetch } from "./http";
import { leerError } from "./control";

// Factura electrónica de ARCA. Las reglas viven en el servidor; acá están las que la caja necesita para mostrar
// qué factura va a salir antes de cobrar (el servidor decide igual y valida todo).

const BASE = `${API_ROOT}/facturacion`;

export const RESPONSABLE_INSCRIPTO = "RESPONSABLE_INSCRIPTO";
export const MONOTRIBUTO = "MONOTRIBUTO";

export const CONDICIONES_EMISOR = [
  { valor: RESPONSABLE_INSCRIPTO, texto: "Responsable Inscripto" },
  { valor: MONOTRIBUTO, texto: "Monotributo" },
];

// Condición frente al IVA del cliente (códigos de ARCA)
export const CONSUMIDOR_FINAL = 5;
export const CONDICIONES_CLIENTE = [
  { id: 1, texto: "IVA Responsable Inscripto" },
  { id: 6, texto: "Responsable Monotributo" },
  { id: 13, texto: "Monotributista Social" },
  { id: 16, texto: "Monotributo Trabajador Independiente Promovido" },
  { id: 4, texto: "IVA Sujeto Exento" },
  { id: 15, texto: "IVA No Alcanzado" },
  { id: 7, texto: "Sujeto No Categorizado" },
  { id: CONSUMIDOR_FINAL, texto: "Consumidor Final" },
];

export const textoCondicion = (id) => CONDICIONES_CLIENTE.find((c) => c.id === Number(id))?.texto ?? "";

// Qué comprobante se hace al cobrar
export const FACTURA_CONSUMIDOR_FINAL = "CONSUMIDOR_FINAL";
export const FACTURA_CLIENTE = "CLIENTE";
export const SIN_FACTURA = "NINGUNA";

/** ¿Está activa la factura electrónica en los datos del negocio? */
export const facturaActiva = (negocio) =>
  !!negocio?.facturacion && !!negocio?.cuit && !!negocio?.condicionIva && !!negocio?.puntoVenta;

const A_FACTURA_A = new Set([1, 6, 13, 16]);

/** Letra de la factura según quién vende y a quién: "A", "B" o "C". */
export function letraFactura(condicionEmisor, condicionCliente) {
  if (condicionEmisor === MONOTRIBUTO) return "C";
  return A_FACTURA_A.has(Number(condicionCliente)) ? "A" : "B";
}

export const soloDigitos = (texto) => String(texto ?? "").replace(/\D/g, "");

/** CUIT o CUIL válido: 11 dígitos con el dígito verificador correcto. */
export function cuitValido(texto) {
  const c = soloDigitos(texto);
  if (c.length !== 11) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(c[i]), 0);
  const resto = 11 - (suma % 11);
  const verificador = resto === 11 ? 0 : resto === 10 ? 9 : resto;
  return verificador === Number(c[10]);
}

/** "20409378472" → "20-40937847-2" (deja igual lo que no tenga 11 dígitos). */
export function formatearCuit(texto) {
  const c = soloDigitos(texto);
  return c.length === 11 ? `${c.slice(0, 2)}-${c.slice(2, 10)}-${c.slice(10)}` : String(texto ?? "");
}

/** Lo que muestra el historial de una venta: "Factura B 00002-00000042", "Factura pendiente"... */
export function estadoComprobante(c) {
  if (!c) return null;
  if (c.estado === "AUTORIZADO") return { texto: `${c.nombre} ${c.numeroCompleto}`, tono: "ok" };
  if (c.estado === "PENDIENTE") return { texto: `${c.nombre} pendiente`, tono: "aviso" };
  if (c.estado === "RECHAZADO") return { texto: `${c.nombre} rechazada`, tono: "error" };
  return { texto: `${c.nombre} cancelada`, tono: "neutro" };
}

/**
 * Datos de factura para mandar con la venta.
 * modo: FACTURA_CONSUMIDOR_FINAL (documento opcional: DNI o CUIT), FACTURA_CLIENTE o SIN_FACTURA.
 */
export function datosFactura(modo, cliente = {}) {
  if (modo === SIN_FACTURA) return { modo };
  if (modo === FACTURA_CONSUMIDOR_FINAL) {
    const documento = soloDigitos(cliente.documento);
    return documento ? { modo, documento, nombre: cliente.nombre?.trim() || null } : { modo };
  }
  return {
    modo,
    documento: soloDigitos(cliente.documento),
    nombre: cliente.nombre?.trim() || null,
    condicionIva: cliente.condicionIva ? Number(cliente.condicionIva) : null,
    domicilio: cliente.domicilio?.trim() || null,
  };
}

async function pedir(url, opciones = {}, porDefecto) {
  const res = await apiFetch(url, {
    ...opciones,
    headers: opciones.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok) throw await leerError(res, porDefecto);
  return res.json();
}

/** Estado de la facturación; probar=true además consulta los servidores de ARCA. */
export const getEstadoFacturacion = (probar = false) =>
  pedir(`${BASE}/estado?probar=${probar}`, {}, "No se pudo leer el estado de la facturación");

export const reintentarComprobante = (id) =>
  pedir(`${BASE}/comprobantes/${id}/reintentar`, { method: "POST" }, "No se pudo reintentar la factura");

/** Clientes ya facturados que coinciden con lo escrito (CUIT, DNI o nombre). */
export const buscarClientesFiscales = (texto) =>
  pedir(`${BASE}/clientes?q=${encodeURIComponent(texto)}`, {}, "No se pudieron buscar clientes");

/** Anula (devuelve) una venta: solo administradores. */
/** Anula una venta; según los permisos puede necesitar una autorización (ver conAutorizacion). */
export const anularVenta = (ventaId, motivo, autorizacion = null) =>
  pedir(`${API_ROOT}/ventas/${ventaId}/anular`, { method: "POST", body: JSON.stringify({ motivo, autorizacion }) },
    "No se pudo anular la venta");

// Desde este total, una factura a consumidor final tiene que llevar DNI o CUIT (RG 5866; el servidor tiene el valor vigente)
export const UMBRAL_IDENTIFICACION = 10_000_000;

/** Qué falta para poder hacer la factura elegida, o "" si está todo. */
export function errorFactura(modo, cliente = {}, total = 0) {
  if (modo === SIN_FACTURA) return "";
  const doc = soloDigitos(cliente.documento);
  if (modo === FACTURA_CONSUMIDOR_FINAL) {
    if (!doc) return total >= UMBRAL_IDENTIFICACION ? "Para este importe hay que poner el DNI o CUIT del cliente" : "";
    if (doc.length === 11) return cuitValido(doc) ? "" : "El CUIT no es válido: revisá los números";
    return doc.length === 7 || doc.length === 8 ? "" : "El DNI tiene 7 u 8 números (o poné un CUIT de 11)";
  }
  if (!cuitValido(doc)) return doc ? "El CUIT no es válido: revisá los números" : "Escribí el CUIT del cliente";
  if (!cliente.nombre?.trim()) return "Escribí el nombre o razón social";
  if (!cliente.condicionIva) return "Elegí la condición frente al IVA";
  return "";
}
