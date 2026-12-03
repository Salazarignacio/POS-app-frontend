// Medios de pago. "tecla" es el número que lo elige en el cartel de cobro.
export const MEDIOS = [
  { valor: "EFECTIVO", texto: "Efectivo", tecla: "1", icono: "fa-money-bill-wave" },
  { valor: "DEBITO", texto: "Débito", tecla: "2", icono: "fa-credit-card" },
  { valor: "CREDITO", texto: "Crédito", tecla: "3", icono: "fa-credit-card" },
  { valor: "TRANSFERENCIA", texto: "Transferencia", tecla: "4", icono: "fa-building-columns" },
  { valor: "QR", texto: "QR", tecla: "5", icono: "fa-qrcode" },
];

const NOMBRES = Object.fromEntries(MEDIOS.map((m) => [m.valor, m.texto]));
NOMBRES.FIADO = "Fiado";

/** Nombre para mostrar; las ventas de antes de los medios de pago no tienen medio. */
export const nombreMedio = (valor) => (valor ? NOMBRES[valor] || valor : "Sin dato");

export const pesos = (n) => `$${Number(n || 0).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

/** Convierte lo que escribe el usuario ("1.500", "1500,50") a número, o NaN. */
export function leerMonto(texto) {
  const t = String(texto ?? "").trim();
  if (!t) return NaN;
  // Con coma: la coma es decimal y los puntos son de miles ("1.500,50")
  if (t.includes(",")) return Number(t.replace(/\./g, "").replace(",", "."));
  // Sin coma, "1.500" o "12.345.678" son puntos de miles; "1500.5" es decimal
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ""));
  return Number(t);
}
