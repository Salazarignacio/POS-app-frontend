import { useEffect, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { MEDIOS, leerMonto, pesos } from "../api/medios";
import { datosFactura, errorFactura, FACTURA_CONSUMIDOR_FINAL, facturaActiva } from "../api/FacturacionService";
import useNegocio from "../context/useNegocio";
import ElegirFactura from "./ElegirFactura";
import "../style/Caja.css";

/**
 * Cartel de cobro: se elige el medio de pago (teclas 1 a 5) y, en efectivo, con cuánto paga para ver el vuelto.
 * Con la factura electrónica activa se elige el comprobante (por defecto, factura a consumidor final).
 * Con tarjeta, QR o transferencia se puede anotar el número de operación o cupón, para encontrar la venta al
 * conciliar con el posnet o la billetera.
 * Enter cobra; Esc cancela. onCobrar({ medioPago, pagaCon, vuelto, factura, operacion }) registra la venta e imprime.
 */
export default function CobrarModal({ show, total, onCobrar, onCancelar }) {
  const [medio, setMedio] = useState("EFECTIVO");
  const [pagaCon, setPagaCon] = useState("");
  const [operacion, setOperacion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const negocio = useNegocio();
  const factura = facturaActiva(negocio);
  const [modoFactura, setModoFactura] = useState(FACTURA_CONSUMIDOR_FINAL);
  const [cliente, setCliente] = useState({});
  const [errorDatos, setErrorDatos] = useState("");
  const pagaConRef = useRef(null);
  const confirmarRef = useRef(null);

  const efectivo = medio === "EFECTIVO";
  const recibido = leerMonto(pagaCon);
  const vuelto = efectivo && recibido > 0 ? Math.round((recibido - total) * 100) / 100 : null;
  const noAlcanza = vuelto !== null && vuelto < 0;

  const alEntrar = () => {
    setMedio("EFECTIVO");
    setPagaCon("");
    setOperacion("");
    setEnviando(false);
    setModoFactura(FACTURA_CONSUMIDOR_FINAL);
    setCliente({});
    setErrorDatos("");
    pagaConRef.current?.focus();
  };

  const elegir = (valor) => {
    setMedio(valor);
    // En efectivo se escribe con cuánto paga; con los demás medios se confirma directo
    setTimeout(() => (valor === "EFECTIVO" ? pagaConRef.current : confirmarRef.current)?.focus(), 0);
  };

  const cobrar = async () => {
    if (enviando || noAlcanza) return;
    const falta = factura ? errorFactura(modoFactura, cliente, total) : "";
    setErrorDatos(falta);
    if (falta) return;
    setEnviando(true);
    try {
      await onCobrar({
        medioPago: medio,
        pagaCon: efectivo && recibido > 0 ? recibido : null,
        vuelto: efectivo && recibido > 0 ? vuelto : null,
        factura: factura ? datosFactura(modoFactura, cliente) : null,
        operacion: !efectivo && operacion.trim() ? operacion.trim() : null,
      });
    } finally {
      setEnviando(false);
    }
  };

  // Teclas 1 a 5 eligen el medio (salvo mientras se escribe el monto)
  useEffect(() => {
    if (!show) return;
    const alTeclear = (e) => {
      // Mientras se escribe (monto, CUIT, nombre) los números son texto, no medios de pago
      const enCampo = ["INPUT", "SELECT", "TEXTAREA"].includes(e.target?.tagName);
      const m = MEDIOS.find((x) => x.tecla === e.key);
      if (m && !enCampo) {
        e.preventDefault();
        elegir(m.valor);
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [show]);

  return (
    <Modal show={show} onHide={onCancelar} onEntered={alEntrar} centered>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          cobrar();
        }}
      >
        <Modal.Header closeButton>
          <Modal.Title className="caja-titulo">Cobrar</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="cobrar-total">
            <span>Total</span>
            <strong className="num">{pesos(total)}</strong>
          </div>

          <div className="cobrar-medios" role="radiogroup" aria-label="Medio de pago">
            {MEDIOS.map((m) => (
              <button
                key={m.valor}
                type="button"
                role="radio"
                aria-checked={medio === m.valor}
                className={`cobrar-medio ${medio === m.valor ? "activo" : ""}`}
                onClick={() => elegir(m.valor)}
                title={`${m.texto} (tecla ${m.tecla})`}
              >
                <i className={`fa-solid ${m.icono}`} aria-hidden="true"></i>
                <span>{m.texto}</span>
                <kbd>{m.tecla}</kbd>
              </button>
            ))}
          </div>

          {efectivo && (
            <div className="cobrar-efectivo">
              <label className="caja-label" htmlFor="cobrar-paga-con">Paga con (opcional)</label>
              <div className="caja-con-signo">
                <span>$</span>
                <input
                  id="cobrar-paga-con"
                  ref={pagaConRef}
                  inputMode="decimal"
                  placeholder={String(total)}
                  value={pagaCon}
                  onChange={(e) => setPagaCon(e.target.value)}
                />
              </div>
              {vuelto !== null && (
                <div className={`cobrar-vuelto ${noAlcanza ? "falta" : ""}`}>
                  {noAlcanza ? (
                    <>Faltan <strong>{pesos(-vuelto)}</strong></>
                  ) : (
                    <>Vuelto <strong>{pesos(vuelto)}</strong></>
                  )}
                </div>
              )}
            </div>
          )}

          {!efectivo && (
            <div className="cobrar-efectivo">
              <label className="caja-label" htmlFor="cobrar-operacion">N.º de operación o cupón (opcional)</label>
              <input
                id="cobrar-operacion"
                className="form-control"
                maxLength={40}
                autoComplete="off"
                placeholder="El que figura en el comprobante del posnet o la app"
                value={operacion}
                onChange={(e) => setOperacion(e.target.value)}
              />
            </div>
          )}

          {factura && (
            <ElegirFactura
              negocio={negocio}
              total={total}
              modo={modoFactura}
              cliente={cliente}
              onModo={(m) => {
                setModoFactura(m);
                setErrorDatos("");
              }}
              onCliente={(c) => {
                setCliente(c);
                setErrorDatos("");
              }}
            />
          )}
          {errorDatos && <div className="caja-error" role="alert">{errorDatos}</div>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline-secondary" onClick={onCancelar}>
            Cancelar <kbd>Esc</kbd>
          </button>
          <button ref={confirmarRef} type="submit" className="btn caja-btn-principal cobrar-confirmar" disabled={enviando || noAlcanza}>
            <i className="fa-solid fa-print" aria-hidden="true"></i>
            {enviando ? "Cobrando..." : "Cobrar e imprimir"} <kbd>Enter</kbd>
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
