import { useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { datosIniciales, validarArticulo } from "../api/fueraCatalogo";
import { pesos } from "../api/medios";
import "../style/Caja.css";

/**
 * Vender algo que no está cargado: el cajero escribe qué es, el precio y cuántos.
 * pedido: { texto, cantidad } con lo que se buscó (o texto vacío si se abrió con el botón); null = cerrado.
 * conAutorizacion: si al cobrar lo va a tener que autorizar un encargado o el administrador (para avisarlo).
 */
export default function FueraCatalogoModal({ pedido, conAutorizacion, onConfirmar, onCancelar }) {
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [codigo, setCodigo] = useState(null);
  const [error, setError] = useState("");
  const nombreRef = useRef(null);
  const precioRef = useRef(null);

  // Al abrir: el nombre (o el código escaneado) y la cantidad que se escribieron en el buscador
  const alAbrir = () => {
    const ini = datosIniciales(pedido?.texto);
    setNombre(ini.nombre);
    setCodigo(ini.codigo);
    setPrecio("");
    setCantidad(String(pedido?.cantidad && Number.isInteger(pedido.cantidad) ? pedido.cantidad : 1));
    setError("");
    (ini.nombre ? precioRef : nombreRef).current?.focus();
  };

  const validado = validarArticulo({ nombre, precio, cantidad });

  const enviar = (e) => {
    e.preventDefault();
    if (validado.error) {
      setError(validado.error);
      return;
    }
    onConfirmar(validado, codigo);
  };

  const cambiar = (setter) => (e) => {
    setter(e.target.value);
    setError("");
  };

  return (
    <Modal show={!!pedido} onHide={onCancelar} centered onEntered={alAbrir}>
      <form onSubmit={enviar}>
        <Modal.Header closeButton>
          <Modal.Title className="caja-titulo">
            <i className="fa-solid fa-tag me-2"></i>
            Vender algo sin cargar
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="caja-ayuda">
            {codigo ? (
              <>
                El código <b>{codigo}</b> no está cargado.{" "}
              </>
            ) : null}
            No descuenta stock y queda con este nombre en el historial, para cargarlo después.
          </p>

          <label className="caja-label" htmlFor="fuera-nombre">Qué es</label>
          <input
            id="fuera-nombre"
            ref={nombreRef}
            className="form-control mb-3"
            autoComplete="off"
            maxLength={100}
            placeholder="Caramelos sueltos"
            value={nombre}
            onChange={cambiar(setNombre)}
          />

          <div className="d-flex gap-3">
            <div className="flex-grow-1">
              <label className="caja-label" htmlFor="fuera-precio">Precio por unidad</label>
              <div className="caja-con-signo">
                <span>$</span>
                <input
                  id="fuera-precio"
                  ref={precioRef}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="1.500"
                  value={precio}
                  onChange={cambiar(setPrecio)}
                />
              </div>
            </div>
            <div style={{ width: "110px" }}>
              <label className="caja-label" htmlFor="fuera-cantidad">Cantidad</label>
              <input
                id="fuera-cantidad"
                className="form-control"
                inputMode="numeric"
                autoComplete="off"
                value={cantidad}
                onChange={cambiar(setCantidad)}
                onFocus={(e) => e.target.select()}
              />
            </div>
          </div>

          {!validado.error && validado.cantidad > 1 && (
            <div className="peso-vista-previa" aria-live="polite">
              {validado.cantidad} × {pesos(validado.precio)} = <b>{pesos(validado.precio * validado.cantidad)}</b>
            </div>
          )}
          {conAutorizacion && (
            <p className="caja-ayuda mt-3 mb-0">
              <i className="fa-solid fa-user-shield me-1"></i>
              Al cobrar lo tiene que autorizar un encargado o el administrador.
            </p>
          )}
          {error && <div className="caja-error" role="alert">{error}</div>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline-secondary" onClick={onCancelar}>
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
