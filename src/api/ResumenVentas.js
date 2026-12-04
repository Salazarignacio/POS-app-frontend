// Resumen de ventas para la IA: los números los calcula la app (no el modelo),
// así la IA solo redacta y no se equivoca con las cuentas.
import { getVentas } from "./VentaService";

const PALABRAS_VENTAS =
  /vend|venta|factur|recaud|caja|cobr|gan[éeó]|ganancia|ingres|me fue|nos fue|ticket|promedio|\bhoy\b|\bayer\b|semana|\bmes\b|rindi|rinde|movimiento|cu[aá]nto hice|cu[aá]nto saqu/i;

/** ¿La pregunta (o la anterior del usuario, para seguimientos como "¿y ayer?") es sobre ventas? */
export function pareceConsultaDeVentas(prompt, history = []) {
  if (PALABRAS_VENTAS.test(prompt)) return true;
  const anterior = [...history].reverse().find((m) => m.role === "user");
  return !!anterior && PALABRAS_VENTAS.test(anterior.content) && prompt.trim().length < 60;
}

function isoLocal(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function sumarDias(iso, dias) {
  const [y, m, d] = iso.split("-").map(Number);
  return isoLocal(new Date(y, m - 1, d + dias));
}
function nombreDia(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
}
function diaCorto(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dia = new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "short" }).replace(".", "");
  return `${dia} ${d}/${m}`;
}
// Montos en pesos enteros: más cortos y más fáciles de copiar sin errores para la IA
const r0 = (n) => Math.round(n);

function resumir(ventas, topN = 5) {
  const total = ventas.reduce((s, v) => s + v.total, 0);
  const descuentos = ventas.reduce((s, v) => s + (v.descuento || 0), 0);
  const articulos = ventas.reduce((s, v) => s + v.cantidadArticulos, 0);
  const porProducto = new Map();
  for (const v of ventas) {
    for (const it of v.items) {
      const k = it.productoId ?? it.articulo;
      const p = porProducto.get(k) || { articulo: it.articulo, unidades: 0, kilos: 0, porPeso: !!it.porPeso, total: 0 };
      // Por peso: se cuentan las ventas para ordenar y los kilos para mostrar
      if (it.porPeso) {
        p.unidades += 1;
        p.kilos = Math.round((p.kilos + it.cantidad) * 1000) / 1000;
      } else {
        p.unidades += it.cantidad;
      }
      p.total += it.subtotal;
      porProducto.set(k, p);
    }
  }
  // Texto corto en lugar de objetos: ocupa mucho menos del límite de tokens de Groq
  const masVendidos = [...porProducto.values()]
    .sort((a, b) => b.unidades - a.unidades || b.total - a.total)
    .slice(0, topN)
    .map((p) => `${p.articulo}: ${p.porPeso ? `${p.kilos} kg` : `${p.unidades} u`}, $${r0(p.total)}`);
  const r = {
    total: r0(total),
    ventas: ventas.length,
    articulos,
    ticketPromedio: ventas.length ? r0(total / ventas.length) : 0,
  };
  if (descuentos > 0) r.descuentos = r0(descuentos);
  if (ventas.length && topN > 0) r.masVendidos = masVendidos;
  return r;
}

function variacion(actual, anterior) {
  if (!anterior) return null;
  return `${actual >= anterior ? "+" : ""}${Math.round(((actual - anterior) / anterior) * 100)}%`;
}

/** Arma el resumen desde el 1° del mes pasado hasta hoy. */
export async function armarResumenVentas() {
  const hoy = isoLocal(new Date());
  const [y, m] = hoy.split("-").map(Number);
  const inicioMes = `${hoy.slice(0, 8)}01`;
  const inicioMesPasado = isoLocal(new Date(y, m - 2, 1));
  const finMesPasado = sumarDias(inicioMes, -1);

  // Las ventas anuladas (devueltas) no cuentan
  const ventas = (await getVentas(inicioMesPasado, hoy)).filter((v) => !v.anuladaEn);
  const dia = (v) => v.fecha.slice(0, 10);
  const entre = (desde, hasta) => ventas.filter((v) => dia(v) >= desde && dia(v) <= hasta);

  const ayer = sumarDias(hoy, -1);
  const mismoDiaSemanaPasada = sumarDias(hoy, -7);
  const ventasHoy = entre(hoy, hoy);

  const porHora = new Map();
  for (const v of ventasHoy) {
    const h = v.fecha.slice(11, 13);
    const x = porHora.get(h) || { ventas: 0, total: 0 };
    x.ventas++;
    x.total += v.total;
    porHora.set(h, x);
  }

  const porDia = [];
  for (let i = 13; i >= 0; i--) {
    const d = sumarDias(hoy, -i);
    const vs = entre(d, d);
    porDia.push(`${diaCorto(d)}: ${vs.length} ventas, $${r0(vs.reduce((s, v) => s + v.total, 0))}`);
  }

  const rHoy = resumir(ventasHoy, 5);
  const rAyer = resumir(entre(ayer, ayer), 3);
  const rSemanaPasada = resumir(entre(mismoDiaSemanaPasada, mismoDiaSemanaPasada), 3);
  const rMes = resumir(entre(inicioMes, hoy), 5);
  // Mes pasado hasta el mismo día, para comparar meses en curso de forma justa
  const mismoDiaMesPasado = isoLocal(new Date(y, m - 2, Math.min(Number(hoy.slice(8)), new Date(y, m - 1, 0).getDate())));

  return {
    hoy: { fecha: hoy, dia: nombreDia(hoy), ...rHoy, ultimaVenta: ventasHoy[0]?.fecha.slice(11, 16) ?? null },
    hoyPorHora: [...porHora.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([h, x]) => `${h} h: ${x.ventas} ventas, $${r0(x.total)}`),
    ayer: { fecha: ayer, dia: nombreDia(ayer), ...rAyer },
    mismoDiaSemanaPasada: { fecha: mismoDiaSemanaPasada, dia: nombreDia(mismoDiaSemanaPasada), ...rSemanaPasada },
    comparaciones: {
      hoyVsAyer: variacion(rHoy.total, rAyer.total),
      hoyVsMismoDiaSemanaPasada: variacion(rHoy.total, rSemanaPasada.total),
    },
    ultimos7Dias: { desde: sumarDias(hoy, -6), hasta: hoy, ...resumir(entre(sumarDias(hoy, -6), hoy)) },
    sieteDiasAnteriores: { desde: sumarDias(hoy, -13), hasta: sumarDias(hoy, -7), ...resumir(entre(sumarDias(hoy, -13), sumarDias(hoy, -7)), 3) },
    esteMes: { desde: inicioMes, hasta: hoy, ...rMes },
    mesPasadoHastaMismoDia: { desde: inicioMesPasado, hasta: mismoDiaMesPasado, ...resumir(entre(inicioMesPasado, mismoDiaMesPasado), 0) },
    mesPasadoCompleto: { desde: inicioMesPasado, hasta: finMesPasado, ...resumir(entre(inicioMesPasado, finMesPasado), 5) },
    ultimos14DiasPorDia: porDia,
  };
}
