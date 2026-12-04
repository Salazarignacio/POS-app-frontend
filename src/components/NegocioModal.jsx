import { useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { guardarNegocio } from "../api/NegocioService";
import useNegocio from "../context/useNegocio";

const CAMPOS = [
  { clave: "nombre", etiqueta: "Nombre del negocio", max: 80, ayuda: "Va arriba en el ticket y en las etiquetas de precio." },
  { clave: "direccion", etiqueta: "Dirección", max: 150, ayuda: "Opcional. Si la dejás vacía, no se imprime." },
  { clave: "telefono", etiqueta: "Teléfono", max: 50, ayuda: "Opcional. Si lo dejás vacío, no se imprime." },
];

// Datos del negocio que se imprimen en el ticket (solo administradores).
export default function NegocioModal({ show, onHide }) {
  const actual = useNegocio();
  const [datos, setDatos] = useState(actual);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const inputNombre = useRef(null);

  const alAbrir = () => {
    setDatos(actual);
    setError("");
    inputNombre.current?.focus();
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (guardando) return;
    if (!datos.nombre.trim()) {
      setError("Escribí el nombre del negocio");
      return;
    }
    setGuardando(true);
    try {
      await guardarNegocio(datos);
      toast.success("Datos del negocio guardados");
      onHide();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered onEntered={alAbrir}>
      <form onSubmit={enviar} className="sesion-form">
        <Modal.Header closeButton>
          <Modal.Title className="usuarios-titulo">
            <i className="fa-solid fa-store me-2"></i>Datos del negocio
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {CAMPOS.map(({ clave, etiqueta, max, ayuda }) => (
            <div key={clave} className="mb-3">
              <label className="form-label" htmlFor={`negocio-${clave}`}>{etiqueta}</label>
              <input
                id={`negocio-${clave}`}
                ref={clave === "nombre" ? inputNombre : undefined}
                className="form-control"
                maxLength={max}
                autoComplete="off"
                value={datos[clave]}
                onChange={(e) => {
                  setDatos({ ...datos, [clave]: e.target.value });
                  setError("");
                }}
              />
              <small className="sesion-ayuda">{ayuda}</small>
            </div>
          ))}
          {error && <div className="sesion-error" role="alert">{error}</div>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline-secondary" onClick={onHide}>
            Cancelar
          </button>
          <button type="submit" className="btn sesion-entrar" disabled={guardando}>
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
