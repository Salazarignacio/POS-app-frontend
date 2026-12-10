import { Button } from "react-bootstrap";
import { pedirLogin } from "../ayuda/destino";
import printlogo from "../assets/printlogo.png";
import { useState, useEffect, useRef } from "react";
import { toast } from "react-hot-toast";
import { CAJA_CERRADA, registrarVenta } from "../api/VentaService";
import { AUTORIZACION_REQUERIDA, anulacionesAlCobrar, limpiarQuitados, registrarCancelacion } from "../api/control";
import { EVENTO_AUTH_REQUERIDA, esAdmin } from "../api/http";
import { esPesado } from "../api/peso";
import { facturaActiva, FACTURA_CONSUMIDOR_FINAL, SIN_FACTURA } from "../api/FacturacionService";
import { useCaja } from "../context/caja";
import CobrarModal from "../components/CobrarModal";
import useSesion from "../context/useSesion";
import useNegocio from "../context/useNegocio";
import FiarModal from "../components/FiarModal";
import TicketImpreso from "../components/TicketImpreso";

// Número de control del ticket no fiscal: fecha y hora más un sufijo al azar
const numeroControl = (fecha, hora) =>
  fecha.replace(/\//g, "") + hora.replace(/:/g, "") + Math.floor(100 + Math.random() * 900);

/** Lo que se imprime: los renglones de la venta registrada (con su IVA) o, si no se registró, los del carrito. */
function lineasDe(venta, prods) {
  if (venta?.items?.length) {
    return venta.items.map((it) => ({
      articulo: it.articulo,
      cantidad: it.cantidad,
      precio: it.precioUnitario,
      porPeso: !!it.porPeso,
      iva: it.iva,
    }));
  }
  return prods.map((p) => ({ articulo: p.articulo, cantidad: p.cantidad, precio: p.precio, porPeso: esPesado(p), iva: p.iva }));
}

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
  // Venta recién registrada (con su factura, si se hizo): es lo que se imprime
  const [vendida, setVendida] = useState(null);
  const negocio = useNegocio();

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
  const registrarEnCaja = async (clienteId, medioPago, factura = null) => {
    const extra = { anulaciones: anulacionesAlCobrar(prods), autorizacion: null, factura };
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
          extra.autorizacion = await pedirAutorizacion(error.message, error.motivo);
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

  // facturar: con la factura electrónica activa, hacer factura a consumidor final e imprimirla
  const fiarA = async (cliente, facturar = false) => {
    if (procesandoRef.current) return;
    procesandoRef.current = true;
    const conFactura = facturaActiva(negocio) && facturar;
    let venta;
    try {
      const factura = facturaActiva(negocio) ? { modo: facturar ? FACTURA_CONSUMIDOR_FINAL : SIN_FACTURA } : null;
      venta = await registrarEnCaja(cliente.id, null, factura);
    } catch (error) {
      procesandoRef.current = false;
      throw error;
    }
    recargarCaja();
    const deuda = (cliente.saldo || 0) + total;
    toast.success(`Anotado a ${cliente.nombre}. Ahora debe $${deuda.toLocaleString("es-AR")}`);
    avisarFactura(venta);
    setShowFiar(false);
    if (conFactura) {
      setCobro({ medioPago: "FIADO", pagaCon: null, vuelto: null });
      setVendida(venta);
      imprimirYLimpiar();
      return;
    }
    procesandoRef.current = false;
    setProductos([]);
    localStorage.removeItem("productos");
    volverAlBuscador();
  };

  /** Si la factura no salió, se avisa: el ticket igual se imprime (como no válido como factura). */
  const avisarFactura = (venta) => {
    const c = venta?.comprobante;
    if (!c) return;
    if (c.estado === "PENDIENTE") {
      toast(`${c.nombre} pendiente: ${c.error || "sin respuesta de ARCA"}. Se reintenta sola; reimprimila desde el Historial.`, {
        icon: "⚠️",
        duration: 8000,
      });
    } else if (c.estado === "RECHAZADO") {
      toast.error(`ARCA rechazó la ${c.nombre}: ${c.error || "sin detalle"}. Revisala en el Historial.`, { duration: 10000 });
    }
  };

  // Esperamos a que termine la animación antes de abrir el cuadro de diálogo de impresión
  const imprimirYLimpiar = () =>
    setTimeout(() => {
      window.print();
      setProductos([]);
      localStorage.removeItem("productos");
      setCobro(null);
      setVendida(null);
      setIsPrinting(false);
      procesandoRef.current = false;
      volverAlBuscador();
    }, 1000);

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
      const venta = await registrarEnCaja(null, datosCobro.medioPago, datosCobro.factura);
      setVendida(venta);
      toast.success("Venta registrada");
      avisarFactura(venta);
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
    imprimirYLimpiar();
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
            {usuario ? (
              <strong>{usuario}</strong>
            ) : (
              <button type="button" className="ticket-iniciar" onClick={pedirLogin} title="Iniciar sesión para vender">
                Iniciar sesión
              </button>
            )}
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
            <strong>{items} {items === 1 ? "artículo" : "artículos"}</strong>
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
        <TicketImpreso
          negocio={negocio}
          lineas={lineasDe(vendida, prods)}
          subtotal={vendida?.subtotal ?? subtotal}
          descuento={vendida?.descuento ?? discount}
          total={vendida?.total ?? total}
          articulos={vendida?.cantidadArticulos ?? items}
          fecha={fechaFormateada}
          hora={hora}
          usuario={usuario}
          cobro={cobro}
          comprobante={vendida?.comprobante ?? null}
          txId={vendida?.id ?? numeroControl(fechaFormateada, hora)}
        />
      </div>

      <div className="ticket-actions">
        <Button
          className={`btn-print w-100 ${isPrinting ? "animating-print" : ""}`}
          onClick={handlePrint}
          title="Cobrar e imprimir el ticket (F9)"
          disabled={prods.length === 0 || isPrinting}
        >
          <img src={printlogo} alt="" aria-hidden="true" />
          <span className="btn-cobrar-texto">
            Cobrar <kbd>F9</kbd>
          </span>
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
