import { useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { abrirCaja } from "../api/CajaService";
import { leerMonto, pesos } from "../api/medios";
import "../style/Caja.css";

/** Abrir la caja: con cuánto efectivo empieza el turno. */
export default function AbrirCajaModal({ show, onAbrir, onCancelar }) {
  const [monto, setMonto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const enviar = async (e) => {
    e.preventDefault();
    const valor = leerMonto(monto === "" ? "0" : monto);
    if (!(valor >= 0)) {
      setError("Escribí un monto válido (puede ser 0)");
      return;
    }
    setGuardando(true);
    setError("");
    try {
      const caja = await abrirCaja(valor);
      toast.success(`Caja abierta con ${pesos(valor)}`);
      setMonto("");
      onAbrir(caja);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal
      show={show}
      onHide={onCancelar}
      centered
      onEntered={() => inputRef.current?.focus()}
    >
      <form onSubmit={enviar}>
        <Modal.Header closeButton>
          <Modal.Title className="caja-titulo">Abrir caja</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="caja-ayuda">
            Para vender hay que abrir la caja. Contá el efectivo con el que empezás (el cambio) y escribilo acá.
          </p>
          <label className="caja-label" htmlFor="caja-inicial">Efectivo inicial</label>
          <div className="caja-con-signo">
            <span>$</span>
            <input
              id="caja-inicial"
              ref={inputRef}
              inputMode="decimal"
              placeholder="0"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              disabled={guardando}
            />
          </div>
          {error && <div className="caja-error" role="alert">{error}</div>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline-secondary" onClick={onCancelar}>
            Cancelar
          </button>
          <button type="submit" className="btn caja-btn-principal" disabled={guardando}>
            {guardando ? "Abriendo..." : "Abrir caja"}
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
