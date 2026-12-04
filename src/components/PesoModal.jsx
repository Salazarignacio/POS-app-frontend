import { useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { formatearCantidad, importe, leerPeso } from "../api/peso";
import { pesos } from "../api/medios";
import "../style/Caja.css";

/**
 * Pide el peso de un producto que se vende por kilo. El cajero solo escribe el peso:
 * el precio por kilo es el del producto y el importe se calcula solo.
 */
export default function PesoModal({ producto, onConfirmar, onCancelar }) {
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const kilos = leerPeso(texto);
  const precioKilo = producto?.precio ?? 0;

  const enviar = (e) => {
    e.preventDefault();
    if (!(kilos > 0)) {
      setError("Escribí el peso: en kilos (0,350) o en gramos (350)");
      return;
    }
    if (kilos > 1000) {
      setError("Es demasiado: revisá el peso");
      return;
    }
    setTexto("");
    setError("");
    onConfirmar(kilos);
  };

  const cancelar = () => {
    setTexto("");
    setError("");
    onCancelar();
  };

  return (
    <Modal show={!!producto} onHide={cancelar} centered onEntered={() => inputRef.current?.focus()}>
      <form onSubmit={enviar}>
        <Modal.Header closeButton>
          <Modal.Title className="caja-titulo">
            <i className="fa-solid fa-weight-scale me-2"></i>
            {producto?.articulo}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="caja-ayuda">
            {pesos(precioKilo)} el kilo. Escribí el peso en kilos (<b>0,350</b>) o en gramos (<b>350</b>).
          </p>
          <label className="caja-label" htmlFor="peso-producto">Peso</label>
          <div className="caja-con-signo">
            <input
              id="peso-producto"
              ref={inputRef}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,350"
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value);
                setError("");
              }}
            />
            <span>kg</span>
          </div>
          {kilos > 0 && (
            <div className="peso-vista-previa" aria-live="polite">
              {formatearCantidad(kilos, true)} × {pesos(precioKilo)} = <b>{pesos(importe(precioKilo, kilos))}</b>
            </div>
          )}
          {error && <div className="caja-error" role="alert">{error}</div>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline-secondary" onClick={cancelar}>
            Cancelar
          </button>
          <button type="submit" className="btn caja-btn-principal">
            Agregar
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
