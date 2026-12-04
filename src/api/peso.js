// Productos por peso (quesos, fiambres): el precio es por kilo y la cantidad va en kilos, hasta el gramo.
// El servidor decide qué producto es por peso y vuelve a calcular el importe: esto es para mostrar y cargar rápido.

/** ¿El producto (o el renglón de una venta) se vende por kilo? */
export const esPesado = (p) => p?.porPeso === true;

const redondearGramo = (kilos) => Math.round(kilos * 1000) / 1000;

/**
 * Lee el peso que escribe el cajero y lo devuelve en kilos, o NaN si no sirve.
 * - Con coma o punto, en kilos: "0,350", "0.350", "1,2" (el punto acá es decimal, como en la balanza).
 * - Un número entero de 10 o más, en gramos: "350" = 0,350 kg. Menos de 10, en kilos: "2" = 2 kg.
 * - Con unidad: "350g", "350 gr", "1,5kg".
 */
export function leerPeso(texto) {
  const t = String(texto ?? "").trim().toLowerCase().replace(/\s+/g, "");
  const m = t.match(/^(\d+(?:[.,]\d+)?)(kg|g|gr)?$/);
  if (!m) return NaN;
  let kilos = Number(m[1].replace(",", "."));
  const unidad = m[2];
  if (unidad === "g" || unidad === "gr") kilos = kilos / 1000;
  else if (!unidad && /^\d+$/.test(m[1]) && kilos >= 10) kilos = kilos / 1000;
  kilos = redondearGramo(kilos);
  return kilos > 0 ? kilos : NaN;
}

/** "0,350 kg" para un producto por peso; "3" (o "2,5" si un dato viejo tiene decimales) para uno por unidad. */
export function formatearCantidad(cantidad, porPeso) {
  const n = Number(cantidad) || 0;
  if (porPeso) {
    return `${n.toLocaleString("es-AR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg`;
  }
  return n.toLocaleString("es-AR", { maximumFractionDigits: 3 });
}

/** Importe de un renglón, redondeado al centavo (igual que el servidor). */
export const importe = (precio, cantidad) => Math.round((Number(precio) || 0) * (Number(cantidad) || 0) * 100) / 100;

/** Suma de pesos sin arrastrar errores de coma flotante (0,1 + 0,2 = 0,3). */
export const sumarPeso = (a, b) => redondearGramo((Number(a) || 0) + (Number(b) || 0));

/** Un producto pesado cuenta como un artículo, pese lo que pese. */
export const articulosDe = (p) => (esPesado(p) ? 1 : Number(p.cantidad) || 0);

/** Cambio de stock con signo: "+3", "-0,35", "0". */
export function formatearDiferencia(n) {
  const v = Number(n) || 0;
  const texto = Math.abs(v).toLocaleString("es-AR", { maximumFractionDigits: 3 });
  return v > 0 ? `+${texto}` : v < 0 ? `-${texto}` : "0";
}
