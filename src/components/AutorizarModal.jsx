import { useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { autorizar } from "../api/control";
import "../style/Caja.css";

/**
 * Un administrador o encargado autoriza en la caja algo que pidió el cajero (descuento, retiro, anulación...).
 * Escribe su usuario y contraseña; la sesión del cajero no cambia. La autorización sirve para esta operación sola.
 */
export default function AutorizarModal({ show, motivo, operacion, onAutorizar, onCancelar }) {
  const [usuario, setUsuario] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const usuarioRef = useRef(null);

  const alEntrar = () => {
    setUsuario("");
    setContrasena("");
    setError("");
    usuarioRef.current?.focus();
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!usuario.trim() || !contrasena) {
      setError("Escribí el usuario y la contraseña del administrador");
      return;
    }
    setEnviando(true);
    setError("");
    try {
      const { autorizacion, usuario: admin } = await autorizar(usuario.trim(), contrasena, operacion);
      setContrasena("");
      onAutorizar(autorizacion, admin);
    } catch (err) {
      setError(err.message);
      setContrasena("");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal show={show} onHide={onCancelar} onEntered={alEntrar} centered backdropClassName="autorizar-fondo" className="autorizar-modal">
      <form onSubmit={enviar}>
        <Modal.Header closeButton>
          <Modal.Title className="caja-titulo">
            <span>
              <i className="fa-solid fa-user-shield me-2" aria-hidden="true"></i>Autorización
            </span>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="caja-ayuda">{motivo}</p>
          <label className="caja-label" htmlFor="autorizar-usuario">Usuario del administrador o encargado</label>
          <input
            id="autorizar-usuario"
            ref={usuarioRef}
            className="form-control mb-2"
            autoComplete="off"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
          />
          <label className="caja-label" htmlFor="autorizar-contrasena">Contraseña</label>
          <input
            id="autorizar-contrasena"
            type="password"
            className="form-control"
            autoComplete="off"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
          />
          {error && <p className="caja-error" role="alert">{error}</p>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline-secondary" onClick={onCancelar}>
            Cancelar
          </button>
          <button type="submit" className="btn caja-btn-principal" disabled={enviando}>
            {enviando ? "Verificando..." : "Autorizar"}
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
