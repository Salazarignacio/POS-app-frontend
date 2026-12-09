import { useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { anularVenta } from "../api/FacturacionService";
import { conAutorizacion } from "../api/control";
import { useCaja } from "../context/caja";
import { pesos } from "../api/medios";
import "../style/Caja.css";

/**
 * Devolución de una venta (según los permisos, puede pedir autorización): vuelve el stock; en efectivo la plata sale de la caja de quien
 * anula; fiada, se descuenta de la cuenta del cliente; facturada, se hace la nota de crédito.
 * onAnulada(venta) recibe la venta actualizada.
 */
export default function AnularVentaModal({ venta, onCerrar, onAnulada }) {
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const motivoRef = useRef(null);
  const { pedirAutorizacion } = useCaja();

  const efectivo = venta?.medioPago === "EFECTIVO";
  const fiada = !!venta?.clienteId;
  const facturada = venta?.comprobante && ["AUTORIZADO", "PENDIENTE"].includes(venta.comprobante.estado);

  const enviar = async (e) => {
    e.preventDefault();
    if (enviando) return;
    if (!motivo.trim()) {
      setError("Escribí por qué se anula (queda registrado)");
      motivoRef.current?.focus();
      return;
    }
    setEnviando(true);
    setError("");
    try {
      onAnulada(await conAutorizacion((a) => anularVenta(venta.id, motivo.trim(), a), pedirAutorizacion));
    } catch (err) {
      if (err.message !== "Sin autorización") setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal
      show={!!venta}
      onHide={() => !enviando && onCerrar()}
      centered
      onEntered={() => {
        setMotivo("");
        setError("");
        motivoRef.current?.focus();
      }}
    >
      <form onSubmit={enviar}>
        <Modal.Header closeButton>
          <Modal.Title className="caja-titulo">
            Anular la venta #{venta?.id}
            <span className="caja-subtitulo">{pesos(venta?.total)}</span>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <ul className="caja-ayuda ps-3">
            <li>Los productos vuelven al stock.</li>
            {efectivo && !fiada && <li>Los {pesos(venta?.total)} salen de tu caja (tiene que estar abierta).</li>}
            {fiada && <li>Se descuenta de la cuenta de {venta?.clienteNombre || "el cliente"}.</li>}
            {!efectivo && !fiada && <li>La devolución de la plata ({venta?.medioPago?.toLowerCase()}) se hace por fuera del sistema.</li>}
            {facturada && <li>Se hace la nota de crédito que anula la {venta.comprobante.nombre}.</li>}
          </ul>
          <label className="caja-label" htmlFor="anular-motivo">Motivo</label>
          <input
            id="anular-motivo"
            ref={motivoRef}
            className="form-control"
            maxLength={200}
            autoComplete="off"
            placeholder="Ej.: el cliente devolvió el producto"
            value={motivo}
            onChange={(e) => {
              setMotivo(e.target.value);
              setError("");
            }}
          />
          {error && <div className="caja-error" role="alert">{error}</div>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline-secondary" onClick={onCerrar} disabled={enviando}>
            Volver
          </button>
          <button type="submit" className="btn btn-danger" disabled={enviando}>
            {enviando ? "Anulando..." : "Anular venta"}
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
