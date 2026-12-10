import { useCallback, useEffect, useMemo, useState } from "react";
import { Spinner } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { getVentas } from "../api/VentaService";
import { estadoComprobante, reintentarComprobante } from "../api/FacturacionService";
import { permitido, puede } from "../api/http";
import useSesion from "../context/useSesion";
import useNegocio from "../context/useNegocio";
import { useCaja } from "../context/caja";
import AnularVentaModal from "./AnularVentaModal";
import TicketImpreso from "./TicketImpreso";
import { nombreMedio } from "../api/medios";
import { articulosDe, formatearCantidad, sumarPeso } from "../api/peso";
import FondoCaja from "./FondoCaja";
import CajasHistorial from "./CajasHistorial";
import Conciliacion from "./Conciliacion";
import { imprimirReporte } from "../api/ReporteVentas";
import "../style/Historial.css";
import "../style/Fiado.css";

// Fecha local en formato AAAA-MM-DD (sin pasar por UTC)
function isoLocal(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function sumarDias(iso, dias) {
  const [y, m, d] = iso.split("-").map(Number);
  return isoLocal(new Date(y, m - 1, d + dias));
}

const pesos = (n) => `$${Number(n || 0).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

function tituloDia(iso, hoy) {
  if (iso === hoy) return "Hoy";
  if (iso === sumarDias(hoy, -1)) return "Ayer";
  const [y, m, d] = iso.split("-").map(Number);
  const txt = new Date(y, m - 1, d).toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(y !== Number(hoy.slice(0, 4)) ? { year: "numeric" } : {}),
  });
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

const RANGOS = [
  { id: "hoy", texto: "Hoy" },
  { id: "7", texto: "7 días" },
  { id: "30", texto: "30 días" },
  { id: "mes", texto: "Este mes" },
];

function rangoDe(id, hoy) {
  if (id === "hoy") return { desde: hoy, hasta: hoy };
  if (id === "7") return { desde: sumarDias(hoy, -6), hasta: hoy };
  if (id === "mes") return { desde: `${hoy.slice(0, 8)}01`, hasta: hoy };
  return { desde: sumarDias(hoy, -29), hasta: hoy };
}

export default function HistorialVentas() {
  const hoy = isoLocal(new Date());
  const [rango, setRango] = useState("7");
  const [desde, setDesde] = useState(rangoDe("7", hoy).desde);
  const [hasta, setHasta] = useState(hoy);
  const [ventas, setVentas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [abiertas, setAbiertas] = useState(() => new Set());
  // Vista: ventas una por una, o cajas (turnos) con su cierre
  const [vistaElegida, setVista] = useState("ventas");
  const sesion = useSesion();
  // Sin sesión (demo de solo lectura) se muestra todo; con sesión, según los permisos
  const verVentas = !sesion || permitido(sesion, "VENTAS_VER");
  const verCajas = !sesion || permitido(sesion, "CAJAS_VER");
  // La conciliación de tarjetas y QR muestra cobros, así que pide el mismo permiso que ver ventas
  const vista =
    vistaElegida === "cajas"
      ? verCajas ? "cajas" : "ventas"
      : vistaElegida === "conciliacion" && verVentas && sesion
        ? "conciliacion"
        : verVentas ? "ventas" : "cajas";
  const puedeAnular = puede(sesion, "VENTA_ANULAR");
  const negocio = useNegocio();
  const caja = useCaja();
  const [anulando, setAnulando] = useState(null);
  const [reintentando, setReintentando] = useState(null);
  // Comprobante a reimprimir: { venta, comprobante, asociado }
  const [aImprimir, setAImprimir] = useState(null);

  useEffect(() => {
    if (!aImprimir) return undefined;
    const t = setTimeout(() => {
      window.print();
      setAImprimir(null);
    }, 100);
    return () => clearTimeout(t);
  }, [aImprimir]);

  const reemplazar = (venta) => setVentas((prev) => prev.map((v) => (v.id === venta.id ? venta : v)));

  const reintentar = async (venta, comprobante) => {
    setReintentando(comprobante.id);
    try {
      const c = await reintentarComprobante(comprobante.id);
      const esNota = venta.notaCredito?.id === c.id;
      reemplazar({ ...venta, [esNota ? "notaCredito" : "comprobante"]: c });
      if (c.estado === "AUTORIZADO") toast.success(`${c.nombre} ${c.numeroCompleto} autorizada`);
      else toast.error(`${c.nombre}: ${c.error || "todavía sin autorizar"}`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setReintentando(null);
    }
  };

  const alAnular = (venta) => {
    setAnulando(null);
    reemplazar(venta);
    caja?.recargar?.(); // la devolución en efectivo cambia la caja abierta
    const nc = venta.notaCredito;
    if (nc && nc.estado !== "AUTORIZADO") {
      toast(`Venta anulada. La ${nc.nombre} quedó pendiente: ${nc.error || "sin respuesta de ARCA"}`, { icon: "⚠️", duration: 8000 });
    } else {
      toast.success(nc ? `Venta anulada con ${nc.nombre} ${nc.numeroCompleto}` : "Venta anulada");
    }
  };

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      setVentas(await getVentas(desde, hasta));
    } catch (e) {
      setError(e.message || "No se pudieron cargar las ventas");
      setVentas([]);
    } finally {
      setCargando(false);
    }
  }, [desde, hasta]);

  useEffect(() => {
    if (verVentas) cargar();
  }, [cargar, verVentas]);

  const elegirRango = (id) => {
    const r = rangoDe(id, hoy);
    setRango(id);
    setDesde(r.desde);
    setHasta(r.hasta);
  };

  // Las ventas anuladas se ven en la lista pero no suman
  const vigentes = useMemo(() => ventas.filter((v) => !v.anuladaEn), [ventas]);

  const resumen = useMemo(() => {
    const total = vigentes.reduce((s, v) => s + v.total, 0);
    const articulos = vigentes.reduce((s, v) => s + v.cantidadArticulos, 0);
    return { total, cantidad: vigentes.length, promedio: vigentes.length ? total / vigentes.length : 0, articulos };
  }, [vigentes]);

  const dias = useMemo(() => {
    const mapa = new Map();
    for (const v of ventas) {
      const dia = v.fecha.slice(0, 10);
      if (!mapa.has(dia)) mapa.set(dia, { dia, ventas: [], total: 0 });
      const g = mapa.get(dia);
      g.ventas.push(v);
      if (!v.anuladaEn) g.total += v.total;
    }
    return [...mapa.values()];
  }, [ventas]);

  // Total por medio de pago (lo fiado aparte: no es plata cobrada)
  const porMedio = useMemo(() => {
    const m = new Map();
    for (const v of vigentes) {
      const k = v.medioPago || (v.clienteId ? "FIADO" : "");
      const prev = m.get(k) || { medio: k, cantidad: 0, total: 0 };
      prev.cantidad += 1;
      prev.total += v.total;
      m.set(k, prev);
    }
    return [...m.values()].sort((a, b) => b.total - a.total);
  }, [vigentes]);

  const masVendidos = useMemo(() => {
    const m = new Map();
    for (const v of vigentes) {
      for (const it of v.items) {
        const k = it.productoId ?? it.articulo;
        const prev = m.get(k) || { articulo: it.articulo, cantidad: 0, veces: 0, porPeso: !!it.porPeso, total: 0 };
        prev.cantidad = it.porPeso ? sumarPeso(prev.cantidad, it.cantidad) : prev.cantidad + it.cantidad;
        // Para ordenar: unidades, o cuántas veces se vendió si es por peso (los kilos no se comparan con unidades)
        prev.veces += articulosDe(it);
        prev.total += it.subtotal;
        m.set(k, prev);
      }
    }
    return [...m.values()].sort((a, b) => b.veces - a.veces || b.total - a.total).slice(0, 5);
  }, [vigentes]);

  const alternar = (id) =>
    setAbiertas((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  return (
    <div className="historial">
      <header className="historial-cabecera">
        <div className="historial-vistas" role="tablist" aria-label="Ver">
          <h2 className="historial-titulo">{vista === "ventas" ? "Historial de ventas" : vista === "cajas" ? "Cajas" : "Tarjetas y QR"}</h2>
          <div className="historial-rangos">
            {verVentas && (
              <button type="button" role="tab" aria-selected={vista === "ventas"} className={vista === "ventas" ? "activo" : ""} onClick={() => setVista("ventas")}>
                Ventas
              </button>
            )}
            {verCajas && (
              <button type="button" role="tab" aria-selected={vista === "cajas"} className={vista === "cajas" ? "activo" : ""} onClick={() => setVista("cajas")}>
                Cajas
              </button>
            )}
            {verVentas && sesion && (
              <button
                type="button"
                role="tab"
                aria-selected={vista === "conciliacion"}
                className={vista === "conciliacion" ? "activo" : ""}
                title="Comparar lo cobrado con tarjeta, QR y transferencia con el posnet y la billetera"
                onClick={() => setVista("conciliacion")}
              >
                Tarjetas y QR
              </button>
            )}
          </div>
        </div>
        <div className="historial-filtros">
          <div className="historial-rangos" role="group" aria-label="Período">
            {RANGOS.map((r) => (
              <button
                key={r.id}
                type="button"
                className={rango === r.id ? "activo" : ""}
                aria-pressed={rango === r.id}
                onClick={() => elegirRango(r.id)}
              >
                {r.texto}
              </button>
            ))}
          </div>
          <div className="historial-fechas">
            <label>
              <span>Desde</span>
              <input
                type="date"
                value={desde}
                max={hasta}
                onChange={(e) => {
                  setRango("");
                  setDesde(e.target.value);
                }}
              />
            </label>
            <label>
              <span>Hasta</span>
              <input
                type="date"
                value={hasta}
                min={desde}
                max={hoy}
                onChange={(e) => {
                  setRango("");
                  setHasta(e.target.value);
                }}
              />
            </label>
          </div>
          {vista === "ventas" && (
            <button
              type="button"
              className="historial-btn historial-pdf"
              title="Imprimir el reporte del período o guardarlo como PDF"
              disabled={cargando || !!error}
              onClick={() => imprimirReporte(ventas, { desde, hasta }, negocio)}
            >
              <i className="fa-solid fa-file-pdf me-1" aria-hidden="true"></i>
              PDF
            </button>
          )}
        </div>
      </header>

      {vista === "conciliacion" ? (
        <Conciliacion fecha={hasta} />
      ) : vista === "cajas" ? (
        <>
          <FondoCaja />
          <CajasHistorial desde={desde} hasta={hasta} />
        </>
      ) : (
      <>
      <section className="historial-resumen" aria-label="Resumen del período">
        <div className="historial-dato principal">
          <span>Total vendido</span>
          <strong>{pesos(resumen.total)}</strong>
        </div>
        <div className="historial-dato">
          <span>Ventas</span>
          <strong>{resumen.cantidad}</strong>
        </div>
        <div className="historial-dato">
          <span>Ticket promedio</span>
          <strong>{pesos(resumen.promedio)}</strong>
        </div>
        <div className="historial-dato">
          <span>Artículos</span>
          <strong>{resumen.articulos}</strong>
        </div>
      </section>

      <div className="historial-cuerpo">
        <section className="historial-lista" aria-label="Ventas por día">
          {cargando ? (
            <div className="historial-vacio">
              <Spinner animation="border" className="custom-spinner" />
            </div>
          ) : error ? (
            <div className="historial-vacio">
              <i className="fa-solid fa-plug-circle-xmark fa-2x mb-3 opacity-50"></i>
              <p className="mb-2">{error}</p>
              <p className="small opacity-75 mb-3">Revisá que el backend esté corriendo.</p>
              <button type="button" className="historial-btn" onClick={cargar}>
                Reintentar
              </button>
            </div>
          ) : dias.length === 0 ? (
            <div className="historial-vacio">
              <i className="fa-solid fa-receipt fa-2x mb-3 opacity-50"></i>
              <p className="fw-bold mb-1">No hay ventas en este período</p>
              <p className="small opacity-75 mb-0">Las ventas se registran solas al cobrar desde la pestaña Ventas.</p>
            </div>
          ) : (
            dias.map((g) => (
              <div key={g.dia} className="historial-dia">
                <div className="historial-dia-cabecera">
                  <h3>{tituloDia(g.dia, hoy)}</h3>
                  <span className="historial-dia-meta">
                    {g.ventas.length} {g.ventas.length === 1 ? "venta" : "ventas"}
                  </span>
                  <strong className="num">{pesos(g.total)}</strong>
                </div>
                <ul className="historial-ventas">
                  {g.ventas.map((v) => {
                    const abierta = abiertas.has(v.id);
                    const estado = estadoComprobante(v.comprobante);
                    return (
                      <li key={v.id} className={`${abierta ? "abierta" : ""} ${v.anuladaEn ? "anulada" : ""}`}>
                        <button
                          type="button"
                          className="historial-venta"
                          aria-expanded={abierta}
                          onClick={() => alternar(v.id)}
                        >
                          <span className="hora num">{v.fecha.slice(11, 16)}</span>
                          <span className="resumen-items">
                            {v.anuladaEn && <span className="comprobante-badge anulada me-2">Anulada</span>}
                            {estado && (
                              <span className={`comprobante-badge ${estado.tono} me-2`} title={v.comprobante.error || ""}>
                                {estado.texto}
                              </span>
                            )}
                            {v.medioPago && v.medioPago !== "FIADO" && (
                              <span className="historial-medio me-2" title={v.operacion ? `Operación ${v.operacion}` : undefined}>
                                {nombreMedio(v.medioPago)}
                                {v.operacion ? ` · ${v.operacion}` : ""}
                              </span>
                            )}
                            {v.clienteId && (
                              <span className="historial-fiado me-2" title="Venta fiada">
                                <i className="fa-solid fa-book-open" aria-hidden="true"></i>
                                Fiado{v.clienteNombre ? ` · ${v.clienteNombre}` : ""}
                              </span>
                            )}
                            {v.items
                              .slice(0, 2)
                              .map((it) => it.articulo)
                              .join(", ")}
                            {v.items.length > 2 && ` y ${v.items.length - 2} más`}
                          </span>
                          <span className="articulos">
                            {v.cantidadArticulos} {v.cantidadArticulos === 1 ? "artículo" : "artículos"}
                          </span>
                          <span className="total num">{pesos(v.total)}</span>
                          <i className={`fa-solid fa-chevron-${abierta ? "up" : "down"} flecha`} aria-hidden="true"></i>
                        </button>
                        {abierta && (
                          <div className="historial-detalle">
                            <table>
                              <thead>
                                <tr>
                                  <th>Producto</th>
                                  <th className="num">Cant.</th>
                                  <th className="num">Precio</th>
                                  <th className="num">Subtotal</th>
                                </tr>
                              </thead>
                              <tbody>
                                {v.items.map((it) => (
                                  <tr key={it.id}>
                                    <td>
                                      {it.articulo}
                                      {it.codigo && <small className="codigo">#{it.codigo}</small>}
                                    </td>
                                    <td className="num">{formatearCantidad(it.cantidad, it.porPeso)}</td>
                                    <td className="num">{pesos(it.precioUnitario)}</td>
                                    <td className="num">{pesos(it.subtotal)}</td>
                                  </tr>
                                ))}
                              </tbody>
                              <tfoot>
                                {v.descuento > 0 && (
                                  <>
                                    <tr>
                                      <td colSpan={3}>Subtotal</td>
                                      <td className="num">{pesos(v.subtotal)}</td>
                                    </tr>
                                    <tr className="descuento">
                                      <td colSpan={3}>Descuento</td>
                                      <td className="num">-{pesos(v.descuento)}</td>
                                    </tr>
                                  </>
                                )}
                                <tr className="total">
                                  <td colSpan={3}>Total</td>
                                  <td className="num">{pesos(v.total)}</td>
                                </tr>
                              </tfoot>
                            </table>
                            <p className="historial-venta-id">
                              Venta #{v.id}
                              {v.usuario && ` · Atendió: ${v.usuario}`}
                            </p>
                            {v.anuladaEn && (
                              <p className="historial-anulada">
                                Anulada el {v.anuladaEn.slice(0, 10).split("-").reverse().join("/")} a las{" "}
                                {v.anuladaEn.slice(11, 16)} por {v.anuladaPor}: {v.motivoAnulacion}
                              </p>
                            )}
                            {[v.comprobante, v.notaCredito]
                              .filter((c) => c && (c.estado === "PENDIENTE" || c.estado === "RECHAZADO"))
                              .map((c) => (
                                <p key={c.id} className="historial-anulada">
                                  {c.nombre} {c.estado === "PENDIENTE" ? "pendiente" : "rechazada"}
                                  {c.error ? `: ${c.error}` : ""}
                                </p>
                              ))}
                            <div className="historial-acciones">
                              <button
                                type="button"
                                className="historial-btn"
                                onClick={() => setAImprimir({ venta: v, comprobante: v.comprobante })}
                              >
                                <i className="fa-solid fa-print me-1" aria-hidden="true"></i>
                                {v.comprobante?.estado === "AUTORIZADO" ? `Reimprimir ${v.comprobante.nombre}` : "Reimprimir ticket"}
                              </button>
                              {v.notaCredito?.estado === "AUTORIZADO" && (
                                <button
                                  type="button"
                                  className="historial-btn"
                                  onClick={() => setAImprimir({ venta: v, comprobante: v.notaCredito, asociado: v.comprobante })}
                                >
                                  <i className="fa-solid fa-print me-1" aria-hidden="true"></i>
                                  Imprimir {v.notaCredito.nombre}
                                </button>
                              )}
                              {[v.comprobante, v.notaCredito]
                                .filter((c) => c && (c.estado === "PENDIENTE" || c.estado === "RECHAZADO"))
                                .map((c) => (
                                  <button
                                    key={c.id}
                                    type="button"
                                    className="historial-btn"
                                    disabled={reintentando === c.id}
                                    onClick={() => reintentar(v, c)}
                                  >
                                    <i className="fa-solid fa-rotate me-1" aria-hidden="true"></i>
                                    {reintentando === c.id ? "Pidiendo a ARCA..." : `Reintentar ${c.nombre}`}
                                  </button>
                                ))}
                              {puedeAnular && !v.anuladaEn && (
                                <button type="button" className="historial-btn peligro" onClick={() => setAnulando(v)}>
                                  <i className="fa-solid fa-rotate-left me-1" aria-hidden="true"></i>
                                  Anular / devolver
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </section>

        {masVendidos.length > 0 && !cargando && !error && (
          <div className="historial-lateral">
          <aside className="historial-top" aria-label="Ventas por medio de pago">
            <h3>Por medio de pago</h3>
            <ul className="historial-medios">
              {porMedio.map((p) => (
                <li key={p.medio || "sin"}>
                  <span className="nombre">{nombreMedio(p.medio)}</span>
                  <span className="cant num">{p.cantidad}</span>
                  <span className="monto num">{pesos(p.total)}</span>
                </li>
              ))}
            </ul>
          </aside>
          <aside className="historial-top" aria-label="Más vendidos del período">
            <h3>Más vendidos</h3>
            <ol>
              {masVendidos.map((p, i) => (
                <li key={i}>
                  <span className="nombre">{p.articulo}</span>
                  <span className="cant num">{p.porPeso ? formatearCantidad(p.cantidad, true) : `${p.cantidad} u.`}</span>
                  <span className="monto num">{pesos(p.total)}</span>
                </li>
              ))}
            </ol>
          </aside>
          </div>
        )}
      </div>
      </>
      )}

      <AnularVentaModal venta={anulando} onCerrar={() => setAnulando(null)} onAnulada={alAnular} />

      {aImprimir && (
        <div className="print-only">
          <TicketImpreso
            negocio={negocio}
            lineas={aImprimir.venta.items.map((it) => ({
              articulo: it.articulo,
              cantidad: it.cantidad,
              precio: it.precioUnitario,
              porPeso: !!it.porPeso,
              iva: it.iva,
            }))}
            subtotal={aImprimir.venta.subtotal}
            descuento={aImprimir.venta.descuento}
            total={aImprimir.venta.total}
            articulos={aImprimir.venta.cantidadArticulos}
            fecha={aImprimir.venta.fecha.slice(0, 10).split("-").reverse().join("/")}
            hora={aImprimir.venta.fecha.slice(11, 16)}
            usuario={aImprimir.venta.usuario}
            cobro={aImprimir.venta.medioPago ? { medioPago: aImprimir.venta.medioPago, pagaCon: null } : null}
            comprobante={aImprimir.comprobante ?? null}
            asociado={aImprimir.asociado}
            txId={aImprimir.venta.id}
          />
        </div>
      )}
    </div>
  );
}
