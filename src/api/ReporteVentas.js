// Reporte de ventas para imprimir o guardar como PDF ("Guardar como PDF" en la ventana de impresión).
// Los números salen de las ventas registradas en el servidor: la IA solo elige el período.
import { getVentas } from "./VentaService";
import { nombreMedio } from "./medios";
import { articulosDe, formatearCantidad, sumarPeso } from "./peso";
import { leerNegocioGuardado } from "./NegocioService";

const MAX_DIAS = 366;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function isoLocal(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** ¿Es una fecha real "AAAA-MM-DD"? (descarta 2026-02-30 y similares) */
function esFecha(iso) {
  if (typeof iso !== "string" || !FECHA.test(iso)) return false;
  const [y, m, d] = iso.split("-").map(Number);
  const f = new Date(y, m - 1, d);
  return f.getFullYear() === y && f.getMonth() === m - 1 && f.getDate() === d;
}

function diasEntre(desde, hasta) {
  const [y1, m1, d1] = desde.split("-").map(Number);
  const [y2, m2, d2] = hasta.split("-").map(Number);
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000) + 1;
}

/**
 * Valida el período (por ejemplo el que eligió la IA) y lo devuelve listo para pedir las ventas.
 * Sin "hasta" se toma un solo día; un "hasta" en el futuro se corta en hoy. Tira Error si no sirve.
 */
export function validarPeriodo(desde, hasta, hoy = isoLocal(new Date())) {
  const h = hasta || desde;
  if (!esFecha(desde) || !esFecha(h)) {
    throw new Error("No entendí el período del reporte. Probá con fechas concretas, por ejemplo \"del 1 al 30 de noviembre\".");
  }
  if (desde > hoy) throw new Error("El período del reporte empieza en el futuro.");
  const hastaReal = h > hoy ? hoy : h;
  if (desde > hastaReal) throw new Error("La fecha de inicio del reporte es posterior a la de fin.");
  if (diasEntre(desde, hastaReal) > MAX_DIAS) throw new Error("El reporte puede abarcar hasta un año.");
  return { desde, hasta: hastaReal };
}

/** Calcula todo lo que muestra el reporte. Las ventas anuladas se listan pero no suman. */
export function armarReporte(ventas, { desde, hasta }) {
  const ordenadas = [...ventas].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
  const vigentes = ordenadas.filter((v) => !v.anuladaEn);
  const anuladas = ordenadas.filter((v) => v.anuladaEn);

  const total = vigentes.reduce((s, v) => s + v.total, 0);
  const descuentos = vigentes.reduce((s, v) => s + (v.descuento || 0), 0);
  const articulos = vigentes.reduce((s, v) => s + (v.cantidadArticulos || 0), 0);

  const medios = new Map();
  for (const v of vigentes) {
    const k = v.medioPago || (v.clienteId ? "FIADO" : "");
    const m = medios.get(k) || { medio: nombreMedio(k), cantidad: 0, total: 0 };
    m.cantidad += 1;
    m.total += v.total;
    medios.set(k, m);
  }

  const productos = new Map();
  for (const v of vigentes) {
    for (const it of v.items || []) {
      const k = it.productoId ?? it.articulo;
      const p = productos.get(k) || { articulo: it.articulo, cantidad: 0, veces: 0, porPeso: !!it.porPeso, total: 0 };
      p.cantidad = it.porPeso ? sumarPeso(p.cantidad, it.cantidad) : p.cantidad + it.cantidad;
      p.veces += articulosDe(it);
      p.total += it.subtotal || 0;
      productos.set(k, p);
    }
  }

  const dias = new Map();
  for (const v of vigentes) {
    const d = v.fecha.slice(0, 10);
    const x = dias.get(d) || { dia: d, cantidad: 0, total: 0 };
    x.cantidad += 1;
    x.total += v.total;
    dias.set(d, x);
  }

  return {
    desde,
    hasta,
    total,
    cantidad: vigentes.length,
    promedio: vigentes.length ? total / vigentes.length : 0,
    articulos,
    descuentos,
    anuladas: { cantidad: anuladas.length, total: anuladas.reduce((s, v) => s + v.total, 0) },
    porMedio: [...medios.values()].sort((a, b) => b.total - a.total),
    masVendidos: [...productos.values()].sort((a, b) => b.veces - a.veces || b.total - a.total).slice(0, 10),
    porDia: [...dias.values()],
    ventas: ordenadas,
  };
}

const esc = (t) =>
  String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plata = (n) => `$${Number(n || 0).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fechaAR = (iso) => iso.split("-").reverse().join("/");

/** Nombre del archivo que propone "Guardar como PDF" (el título del documento). */
export function tituloReporte(reporte, negocio) {
  const periodo =
    reporte.desde === reporte.hasta ? fechaAR(reporte.desde) : `${fechaAR(reporte.desde)} al ${fechaAR(reporte.hasta)}`;
  return `Ventas ${periodo.replaceAll("/", "-")} - ${negocio?.nombre || "Mi negocio"}`;
}

/** Documento HTML completo (A4) del reporte. Todo texto que viene de datos se escapa. */
export function htmlReporte(reporte, negocio, generado = new Date()) {
  const r = reporte;
  const periodo = r.desde === r.hasta ? fechaAR(r.desde) : `del ${fechaAR(r.desde)} al ${fechaAR(r.hasta)}`;
  const contacto = [negocio?.direccion, negocio?.telefono].filter(Boolean).map(esc).join(" · ");
  const filas = (lista, celdas) => lista.map((x) => `<tr>${celdas(x)}</tr>`).join("");

  const tablaMedios = r.porMedio.length
    ? `<table><thead><tr><th>Medio de pago</th><th class="n">Ventas</th><th class="n">Total</th></tr></thead><tbody>${filas(
        r.porMedio,
        (m) => `<td>${esc(m.medio)}</td><td class="n">${m.cantidad}</td><td class="n">${plata(m.total)}</td>`,
      )}</tbody></table>`
    : "";

  const tablaProductos = r.masVendidos.length
    ? `<table><thead><tr><th>Producto</th><th class="n">Cantidad</th><th class="n">Total</th></tr></thead><tbody>${filas(
        r.masVendidos,
        (p) =>
          `<td>${esc(p.articulo)}</td><td class="n">${esc(p.porPeso ? formatearCantidad(p.cantidad, true) : `${p.cantidad} u.`)}</td><td class="n">${plata(p.total)}</td>`,
      )}</tbody></table>`
    : "";

  const tablaDias =
    r.porDia.length > 1
      ? `<h2>Por día</h2><table><thead><tr><th>Día</th><th class="n">Ventas</th><th class="n">Total</th></tr></thead><tbody>${filas(
          r.porDia,
          (d) => `<td>${fechaAR(d.dia)}</td><td class="n">${d.cantidad}</td><td class="n">${plata(d.total)}</td>`,
        )}</tbody></table>`
      : "";

  const tablaVentas = r.ventas.length
    ? `<table class="ventas"><thead><tr><th>Fecha</th><th>N°</th><th>Usuario</th><th>Medio</th><th>Cliente</th><th class="n">Total</th></tr></thead><tbody>${filas(
        r.ventas,
        (v) =>
          `<td>${fechaAR(v.fecha.slice(0, 10))} ${esc(v.fecha.slice(11, 16))}</td><td>${esc(v.id)}</td><td>${esc(v.usuario || "")}</td>` +
          `<td>${esc(nombreMedio(v.medioPago || (v.clienteId ? "FIADO" : "")))}</td><td>${esc(v.clienteNombre || "")}</td>` +
          `<td class="n">${v.anuladaEn ? `<s>${plata(v.total)}</s> <span class="anulada">Anulada</span>` : plata(v.total)}</td>`,
      )}</tbody></table>`
    : `<p class="vacio">No hubo ventas en el período.</p>`;

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(tituloReporte(r, negocio))}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #111; font-size: 11px; margin: 0; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #111; padding-bottom: 6px; margin-bottom: 12px; }
  h1 { font-size: 18px; margin: 0; }
  h2 { font-size: 13px; margin: 16px 0 6px; }
  .sub { color: #555; }
  .datos { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 6px; }
  .dato { border: 1px solid #ccc; border-radius: 6px; padding: 6px 8px; }
  .dato span { display: block; color: #555; font-size: 10px; }
  .dato strong { font-size: 14px; }
  .notas { color: #555; margin: 4px 0 0; }
  .columnas { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 3px 4px; border-bottom: 1px solid #ddd; vertical-align: top; }
  th { border-bottom: 1.5px solid #111; font-size: 10px; text-transform: uppercase; letter-spacing: .02em; }
  .n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  .anulada { font-size: 9px; border: 1px solid #999; border-radius: 3px; padding: 0 3px; }
  .vacio { color: #555; }
  footer { margin-top: 14px; color: #777; font-size: 9px; }
</style></head>
<body>
<header>
  <div><h1>${esc(negocio?.nombre || "Mi negocio")}</h1>${contacto ? `<div class="sub">${contacto}</div>` : ""}</div>
  <div class="n"><strong>Reporte de ventas</strong><div class="sub">${periodo}</div></div>
</header>
<section class="datos">
  <div class="dato"><span>Total vendido</span><strong>${plata(r.total)}</strong></div>
  <div class="dato"><span>Ventas</span><strong>${r.cantidad}</strong></div>
  <div class="dato"><span>Ticket promedio</span><strong>${plata(r.promedio)}</strong></div>
  <div class="dato"><span>Artículos</span><strong>${r.articulos}</strong></div>
</section>
<p class="notas">${r.descuentos > 0 ? `Descuentos: ${plata(r.descuentos)}. ` : ""}${
    r.anuladas.cantidad
      ? `Anuladas: ${r.anuladas.cantidad} (${plata(r.anuladas.total)}), no suman al total.`
      : ""
  }</p>
<div class="columnas">
  <section>${tablaMedios ? `<h2>Por medio de pago</h2>${tablaMedios}` : ""}</section>
  <section>${tablaProductos ? `<h2>Más vendidos</h2>${tablaProductos}` : ""}</section>
</div>
${tablaDias}
<h2>Ventas</h2>
${tablaVentas}
<footer>Generado el ${generado.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })} · Lo fiado figura como venta aunque todavía no se haya cobrado.</footer>
</body></html>`;
}

/**
 * Abre la ventana de impresión con el documento, en un iframe oculto: no la frena el bloqueo de ventanas
 * emergentes (la IA responde después del clic) y no usa los estilos de impresión del ticket.
 */
export function imprimirDocumento(html) {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  doc.open();
  doc.write(html);
  doc.close();
  const win = iframe.contentWindow;
  const quitar = () => setTimeout(() => iframe.remove(), 500);
  win.addEventListener("afterprint", quitar, { once: true });
  setTimeout(() => {
    win.focus();
    win.print();
    quitar();
  }, 100);
}

/** Imprime (o guarda como PDF) el reporte de ventas ya cargadas. Devuelve el reporte. */
export function imprimirReporte(ventas, periodo, negocio = leerNegocioGuardado()) {
  const reporte = armarReporte(ventas, periodo);
  imprimirDocumento(htmlReporte(reporte, negocio));
  return reporte;
}

/** Busca las ventas del período en el servidor y abre el reporte. Para la IA. */
export async function generarReporteVentas(desde, hasta) {
  const periodo = validarPeriodo(desde, hasta);
  const ventas = await getVentas(periodo.desde, periodo.hasta);
  return imprimirReporte(ventas, periodo);
}
