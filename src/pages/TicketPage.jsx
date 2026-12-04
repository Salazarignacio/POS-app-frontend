import { Button } from "react-bootstrap";
import printlogo from "../assets/printlogo.png";
import { useState, useEffect, useRef } from "react";
import { toast } from "react-hot-toast";
import { CAJA_CERRADA, registrarVenta } from "../api/VentaService";
import { AUTORIZACION_REQUERIDA, anulacionesAlCobrar, limpiarQuitados, registrarCancelacion } from "../api/control";
import { EVENTO_AUTH_REQUERIDA, esAdmin } from "../api/http";
import { nombreMedio } from "../api/medios";
import { esPesado, formatearCantidad, importe } from "../api/peso";
import { useCaja } from "../context/caja";
import CobrarModal from "../components/CobrarModal";
import useSesion from "../context/useSesion";
import useNegocio from "../context/useNegocio";
import FiarModal from "../components/FiarModal";

const TicketToPrint = ({ total, subtotal, discount, items, prods, fecha, hora, usuario, cobro }) => {
  // Sufijo al azar elegido una sola vez: el número no cambia si el ticket se vuelve a renderizar
  const [sufijo] = useState(() => Math.floor(100 + Math.random() * 900));
  const txId = fecha.replace(/\//g, "") + hora.replace(/:/g, "") + sufijo;
  const negocio = useNegocio();

  return (
    <div className="printable-ticket">
      <div className="ticket-header">
        <h1 className="ticket-brand">{negocio.nombre.toUpperCase()}</h1>
        <p className="ticket-subtitle">COMPROBANTE DE COMPRA</p>
        <div className="ticket-store-info">
          {usuario && <p>Atendió: {usuario}</p>}
          {negocio.direccion && <p>Dirección: {negocio.direccion}</p>}
          {negocio.telefono && <p>Tel: {negocio.telefono}</p>}
        </div>
        <div className="ticket-meta-info">
          <div><span>FECHA:</span> <span>{fecha}</span></div>
          <div><span>HORA:</span> <span>{hora}</span></div>
          <div><span>TRANS:</span> <span>#{txId}</span></div>
        </div>
      </div>

      <div className="ticket-divider-dashed"></div>

      {/* Encabezados de tabla */}
      <div className="ticket-table-header">
        <span>CANT / DETALLE</span>
        <span>SUBTOTAL</span>
      </div>

      <div className="ticket-divider-dashed"></div>

      <div className="ticket-items">
        {prods.map((p, i) => (
          <div key={i} className="ticket-item-row">
            <div className="item-row-top">
              <span className="item-name">{p.articulo.toUpperCase()}</span>
            </div>
            <div className="item-row-bottom">
              <span className="item-qty-price">
                {formatearCantidad(p.cantidad, esPesado(p))} x ${p.precio.toLocaleString("es-AR")}
                {esPesado(p) ? "/kg" : ""}
              </span>
              <span className="item-subtotal">${importe(p.precio, p.cantidad).toLocaleString("es-AR")}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="ticket-divider-dashed"></div>

      <div className="ticket-footer">
        <div className="footer-row">
          <span>CANT. ARTICULOS:</span>
          <span>{items}</span>
        </div>
        {discount > 0 && (
          <>
            <div className="footer-row">
              <span>SUBTOTAL:</span>
              <span>${subtotal.toLocaleString("es-AR")}</span>
            </div>
            <div className="footer-row discount-row">
              <span>DESCUENTO APLICADO:</span>
              <span>-${discount.toLocaleString("es-AR")}</span>
            </div>
          </>
        )}
        
        <div className="footer-row-total">
          <span>TOTAL COMPRA:</span>
          <span>${total.toLocaleString("es-AR")}</span>
        </div>
        {cobro && (
          <>
            <div className="footer-row">
              <span>PAGO:</span>
              <span>{nombreMedio(cobro.medioPago).toUpperCase()}</span>
            </div>
            {cobro.pagaCon != null && (
              <>
                <div className="footer-row">
                  <span>PAGA CON:</span>
                  <span>${cobro.pagaCon.toLocaleString("es-AR")}</span>
                </div>
                <div className="footer-row">
                  <span>VUELTO:</span>
                  <span>${cobro.vuelto.toLocaleString("es-AR")}</span>
                </div>
              </>
            )}
          </>
        )}
        
        <div className="ticket-divider-dashed"></div>
        
        <div className="thanks-section">
          <p className="thanks-title">¡GRACIAS POR SU COMPRA!</p>
          <p className="thanks-subtitle">Conserve este ticket</p>
        </div>
        
        {/* Código de barras simulado para el ticket */}
        <div className="ticket-barcode-wrapper">
          <svg className="ticket-barcode" viewBox="0 0 100 20">
            <rect x="0" y="0" width="3" height="20" fill="black" />
            <rect x="5" y="0" width="1" height="20" fill="black" />
            <rect x="8" y="0" width="2" height="20" fill="black" />
            <rect x="12" y="0" width="4" height="20" fill="black" />
            <rect x="18" y="0" width="1" height="20" fill="black" />
            <rect x="21" y="0" width="3" height="20" fill="black" />
            <rect x="26" y="0" width="1" height="20" fill="black" />
            <rect x="29" y="0" width="2" height="20" fill="black" />
            <rect x="33" y="0" width="4" height="20" fill="black" />
            <rect x="39" y="0" width="1" height="20" fill="black" />
            <rect x="42" y="0" width="3" height="20" fill="black" />
            <rect x="47" y="0" width="2" height="20" fill="black" />
            <rect x="51" y="0" width="1" height="20" fill="black" />
            <rect x="54" y="0" width="4" height="20" fill="black" />
            <rect x="60" y="0" width="2" height="20" fill="black" />
            <rect x="64" y="0" width="1" height="20" fill="black" />
            <rect x="67" y="0" width="3" height="20" fill="black" />
            <rect x="72" y="0" width="2" height="20" fill="black" />
            <rect x="76" y="0" width="1" height="20" fill="black" />
            <rect x="79" y="0" width="4" height="20" fill="black" />
            <rect x="85" y="0" width="2" height="20" fill="black" />
            <rect x="89" y="0" width="1" height="20" fill="black" />
            <rect x="92" y="0" width="3" height="20" fill="black" />
            <rect x="97" y="0" width="3" height="20" fill="black" />
          </svg>
          <span className="ticket-transaction-id">TX-{txId}</span>
        </div>
      </div>
    </div>
  );
};

export default function TicketPage({ total, subtotal, discount, items, prods, setProductos }) {
  const [animarTotal, setAnimarTotal] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  // Bloqueo inmediato (el estado de React tarda un render): evita registrar dos veces
  // la misma venta si se aprieta F9 dos veces o se repite la tecla.
  const procesandoRef = useRef(false);
  const [showFiar, setShowFiar] = useState(false);
  // Quien tiene la sesión iniciada: se muestra en el resumen y en el ticket impreso.
  // La venta la registra el backend a nombre de este mismo usuario (lo toma del token).
  const sesion = useSesion();
  const usuario = sesion?.usuario ?? null;
  // Caja por turnos: para cobrar o fiar hay que tener la caja abierta
  const { asegurarCaja, marcarCerrada, pedirAutorizacion, recargar: recargarCaja } = useCaja();
  const admin = esAdmin(sesion);
  const [showCobrar, setShowCobrar] = useState(false);
  // Medio de pago, con cuánto pagó y vuelto: se imprimen en el ticket
  const [cobro, setCobro] = useState(null);

  /** Sin sesión pide iniciarla; sin caja abierta pide abrirla. Devuelve false si no se puede seguir. */
  const listoParaCobrar = async () => {
    if (!sesion) {
      window.dispatchEvent(new Event(EVENTO_AUTH_REQUERIDA));
      return false;
    }
    try {
      await asegurarCaja();
      return true;
    } catch {
      volverAlBuscador();
      return false;
    }
  };

  /**
   * Registra la venta junto con lo que se sacó del carrito. Si el servidor dice que la caja está cerrada,
   * pide abrirla; si falta la autorización de un administrador (precio rebajado o descuento), la pide.
   * Después reintenta. Cancelar cualquiera de los dos carteles corta el cobro.
   */
  const registrarEnCaja = async (clienteId, medioPago) => {
    const extra = { anulaciones: anulacionesAlCobrar(prods), autorizacion: null };
    for (let intento = 0; ; intento++) {
      try {
        const venta = await registrarVenta(prods, discount, clienteId, medioPago, extra);
        limpiarQuitados();
        return venta;
      } catch (error) {
        if (intento >= 2) throw error;
        if (error.codigo === CAJA_CERRADA) {
          marcarCerrada();
          await asegurarCaja();
        } else if (error.codigo === AUTORIZACION_REQUERIDA) {
          extra.autorizacion = await pedirAutorizacion(error.message);
        } else {
          throw error;
        }
      }
    }
  };

  const volverAlBuscador = () =>
    setTimeout(() => document.querySelector(".searcher-container .search-input")?.focus(), 0);

  const handleCancelarVenta = async () => {
    if (procesandoRef.current || prods.length === 0 || showFiar || showCobrar) return;
    const ok = window.confirm("¿Cancelar la venta actual?");
    if (!ok) {
      volverAlBuscador();
      return;
    }
    // El carrito cancelado queda registrado a nombre del cajero (lo ve el administrador en la caja)
    if (sesion) {
      procesandoRef.current = true;
      try {
        await registrarCancelacion(prods);
      } catch (error) {
        toast.error(`No se pudo cancelar: ${error.message}`);
        return;
      } finally {
        procesandoRef.current = false;
        volverAlBuscador();
      }
    } else {
      limpiarQuitados();
    }
    setProductos([]);
    localStorage.removeItem("productos");
    volverAlBuscador();
  };

  // Fiar: se elige el cliente en un cartel y la venta queda anotada en su cuenta (sin imprimir)
  const abrirFiar = async () => {
    if (prods.length === 0 || procesandoRef.current || showCobrar) return;
    if (await listoParaCobrar()) setShowFiar(true);
  };

  const fiarA = async (cliente) => {
    if (procesandoRef.current) return;
    procesandoRef.current = true;
    try {
      await registrarEnCaja(cliente.id, null);
    } finally {
      procesandoRef.current = false;
    }
    recargarCaja();
    const deuda = (cliente.saldo || 0) + total;
    toast.success(`Anotado a ${cliente.nombre}. Ahora debe $${deuda.toLocaleString("es-AR")}`);
    setShowFiar(false);
    setProductos([]);
    localStorage.removeItem("productos");
    volverAlBuscador();
  };

  // F9: se abre el cartel de cobro (medio de pago y vuelto)
  const handlePrint = async () => {
    if (prods.length === 0 || procesandoRef.current || showFiar || showCobrar) return;
    procesandoRef.current = true;
    const listo = await listoParaCobrar();
    procesandoRef.current = false;
    if (listo) setShowCobrar(true);
  };

  const cancelarCobro = () => {
    setShowCobrar(false);
    volverAlBuscador();
  };

  // Confirmado el cobro: registra la venta (detalle, stock y caja en una sola operación) e imprime
  const cobrar = async (datosCobro) => {
    if (procesandoRef.current) return;
    procesandoRef.current = true;
    setCobro(datosCobro);
    setIsPrinting(true);

    try {
      await registrarEnCaja(null, datosCobro.medioPago);
      toast.success("Venta registrada");
    } catch (error) {
      // Sin sesión se abre el login; si se canceló abrir la caja o la autorización, no se cobra: el carrito queda igual
      if (error.status === 401 || error.message === "Caja cerrada" || error.message === "Sin autorización") {
        setIsPrinting(false);
        procesandoRef.current = false;
        return;
      }
      console.error("Error al registrar la venta:", error);
      // Imprimir sin registrar la venta deja el cobro fuera de la caja: solo un administrador puede
      if (!admin) {
        toast.error(`No se pudo registrar la venta: ${error.message}`);
        setIsPrinting(false);
        procesandoRef.current = false;
        return;
      }
      const seguir = window.confirm(
        `No se pudo registrar la venta (${error.message}).

` +
          "¿Imprimir el ticket igual? La venta no va a quedar en el historial ni en la caja, ni se va a descontar el stock.",
      );
      if (!seguir) {
        setIsPrinting(false);
        procesandoRef.current = false;
        return;
      }
    }

    setShowCobrar(false);
    recargarCaja();
    // Esperamos a que termine la animación antes de abrir el cuadro de diálogo de impresión
    setTimeout(() => {
      window.print();
      setProductos([]);
      localStorage.removeItem("productos");
      setCobro(null);
      setIsPrinting(false);
      procesandoRef.current = false;
      volverAlBuscador();
    }, 1000);
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey && e.key.toLowerCase() === "p") || e.key === "F9") {
        e.preventDefault();
        if (!e.repeat) handlePrint();
      }
      if (e.key === "F10") {
        e.preventDefault();
        if (!e.repeat) handleCancelarVenta();
      }
      if (e.key === "F8") {
        e.preventDefault();
        if (!e.repeat) abrirFiar();
      }
    };

    // El botón "Fiar" está junto al buscador y avisa con este evento
    const alPedirFiar = () => abrirFiar();

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("abrir-fiar", alPedirFiar);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("abrir-fiar", alPedirFiar);
    };
  }, [prods, handlePrint, handleCancelarVenta]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = new Date();
  const fechaFormateada = now.toLocaleDateString("es-AR");
  const hora = now.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const totalFormateado = total.toLocaleString("es-AR");

  useEffect(() => {
    setAnimarTotal(true);
    const timer = setTimeout(() => {
      setAnimarTotal(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [total]);

  return (
    <div className="t-page">
      <div className="ticket-content">
        <h3 className="ticket-title">Resumen de Venta</h3>

        <div className="ticket-info">
          <div className="ticket-row ticket-row-meta">
            <span>
              <i className="fa-regular fa-circle-user"></i>
            </span>
            <strong>{usuario ?? "Sin sesión"}</strong>
          </div>
          <div className="ticket-row ticket-row-meta">
            <i className="fa-regular fa-calendar-days"></i>
            <strong>{fechaFormateada}</strong>
          </div>
          <div className="ticket-row ticket-row-meta">
            <span>
              <i className="fa-regular fa-clock"></i>
            </span>
            <strong>{hora}</strong>
          </div>
          <div className="ticket-row">
            <i className="fa-solid fa-cart-shopping"></i>
            <strong>{items} artículos</strong>
          </div>

          {discount > 0 && (
            <>
              <div className="ticket-row small opacity-75">
                <span>Subtotal</span>
                <span>${subtotal.toLocaleString("es-AR")}</span>
              </div>
              <div className="ticket-row small text-danger">
                <span>Descuento</span>
                <span>-${discount.toLocaleString("es-AR")}</span>
              </div>
            </>
          )}

          <div
            className={`ticket-row total ${animarTotal ? "total-animado" : ""}`}
          >
            <span>Total</span>
            <strong>${totalFormateado} </strong>
          </div>
        </div>
      </div>

      <div className="print-only">
        <TicketToPrint
          total={total}
          subtotal={subtotal}
          discount={discount}
          items={items}
          prods={prods}
          fecha={fechaFormateada}
          hora={hora}
          usuario={usuario}
          cobro={cobro}
        />
      </div>

      <div className="ticket-actions">
        <Button
          className={`btn-print w-100 ${isPrinting ? "animating-print" : ""}`}
          onClick={handlePrint}
          title="Imprimir (F9 / Ctrl+P)"
          disabled={prods.length === 0 || isPrinting}
        >
          <img src={printlogo} alt="Imprimir" />
          <span className="btn-print-text">Imprimir</span>
        </Button>
        <Button
          className="btn-cancel w-100"
          onClick={handleCancelarVenta}
          title="Cancelar Venta (F10)"
          disabled={prods.length === 0 || isPrinting}
        >
          Cancelar <span className="btn-text-extra">Compra</span> <i className="fa-solid fa-arrow-rotate-left"></i>
        </Button>
      </div>

      <CobrarModal show={showCobrar} total={total} onCobrar={cobrar} onCancelar={cancelarCobro} />

      <FiarModal
        show={showFiar}
        total={total}
        onCerrar={() => {
          setShowFiar(false);
          volverAlBuscador();
        }}
        onElegir={fiarA}
      />
    </div>
  );
}
