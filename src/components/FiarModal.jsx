import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Spinner } from "react-bootstrap";
import { getClientes, crearCliente } from "../api/ClienteService";
import { conAutorizacion } from "../api/control";
import { useCaja } from "../context/caja";
import { facturaActiva } from "../api/FacturacionService";
import useNegocio from "../context/useNegocio";
import "../style/Fiado.css";

const pesos = (n) => `$${Number(n || 0).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

const normalizar = (s) =>
  (s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/**
 * Elegir (o crear) el cliente al que se le anota la venta.
 * onElegir(cliente, facturar) debe registrar la venta; si tira error, el cartel queda abierto.
 * facturar: con la factura electrónica activa, se puede hacer factura a consumidor final (se imprime).
 */
export default function FiarModal({ show, total, onCerrar, onElegir }) {
  const { pedirAutorizacion } = useCaja();
  const [clientes, setClientes] = useState([]);
  const [texto, setTexto] = useState("");
  const [indice, setIndice] = useState(0);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [facturar, setFacturar] = useState(false);
  const conFactura = facturaActiva(useNegocio());
  const inputRef = useRef(null);
  const itemsRef = useRef([]);

  // Al abrirse: se limpia y se cargan los clientes con su saldo actual
  const alAbrir = () => {
    setTexto("");
    setIndice(-1); // nada elegido: Enter no anota hasta escribir o elegir con las flechas
    setError("");
    setFacturar(false);
    setCargando(true);
    getClientes()
      .then((data) => setClientes(Array.isArray(data) ? data : []))
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  };

  const filtrados = useMemo(() => {
    const q = normalizar(texto);
    if (!q) return clientes;
    return clientes.filter((c) => normalizar(c.nombre).includes(q));
  }, [clientes, texto]);

  const existeExacto = filtrados.some((c) => normalizar(c.nombre) === normalizar(texto));
  const puedeCrear = texto.trim().length > 0 && !existeExacto;
  // Opciones navegables: clientes filtrados y, al final, "crear nuevo"
  const opciones = puedeCrear ? [...filtrados, { nuevo: true }] : filtrados;

  useEffect(() => {
    itemsRef.current[indice]?.scrollIntoView({ block: "nearest" });
  }, [indice]);

  const elegir = async (opcion) => {
    if (!opcion || guardando) return;
    setGuardando(true);
    setError("");
    try {
      // Un cajero necesita la autorización de un administrador para crear un cliente nuevo
      const cliente = opcion.nuevo
        ? await conAutorizacion((autorizacion) => crearCliente(texto.trim(), "", { autorizacion }), pedirAutorizacion)
        : opcion;
      await onElegir(cliente, conFactura && facturar);
    } catch (e) {
      setError(e.message === "Sin autorización" ? "" : e.message || "No se pudo anotar la venta");
      setGuardando(false);
      inputRef.current?.focus();
      return;
    }
    setGuardando(false);
  };

  const alTeclear = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndice((i) => Math.min(i + 1, opciones.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndice((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      // Con el campo vacío y nada elegido no se anota nada: evita fiarle al primero de la lista por error
      if (indice < 0) {
        setError("Escribí el nombre del cliente o elegilo con las flechas.");
        return;
      }
      elegir(opciones[indice]);
    }
  };

  return (
    <Modal
      show={show}
      onHide={() => !guardando && onCerrar()}
      onShow={alAbrir}
      onEntered={() => inputRef.current?.focus()}
      centered
      contentClassName="fiado-modal"
    >
      <Modal.Header closeButton>
        <Modal.Title>
          Fiar {pesos(total)}
          <small>¿A quién se lo anotás?</small>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <input
          ref={inputRef}
          className="fiado-input"
          type="text"
          placeholder="Nombre del cliente"
          aria-label="Nombre del cliente"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setIndice(e.target.value.trim() ? 0 : -1);
            setError("");
          }}
          onKeyDown={alTeclear}
          disabled={guardando}
          autoComplete="off"
        />

        {conFactura && (
          <label className="fiado-facturar">
            <input type="checkbox" checked={facturar} onChange={(e) => setFacturar(e.target.checked)} disabled={guardando} />{" "}
            Hacer factura a consumidor final e imprimirla
          </label>
        )}

        {error && <p className="fiado-error">{error}</p>}

        <ul className="fiado-opciones" role="listbox" aria-label="Clientes">
          {cargando && (
            <li className="fiado-vacio">
              <Spinner animation="border" size="sm" className="custom-spinner" /> Cargando clientes...
            </li>
          )}
          {!cargando && opciones.length === 0 && (
            <li className="fiado-vacio">Escribí el nombre del cliente para crearlo.</li>
          )}
          {opciones.map((o, i) => (
            <li key={o.nuevo ? "nuevo" : o.id} ref={(el) => (itemsRef.current[i] = el)}>
              <button
                type="button"
                role="option"
                aria-selected={i === indice}
                className={`fiado-opcion ${i === indice ? "activa" : ""} ${o.nuevo ? "nuevo" : ""}`}
                onMouseEnter={() => setIndice(i)}
                onClick={() => elegir(o)}
                disabled={guardando}
                tabIndex={-1}
              >
                {o.nuevo ? (
                  <>
                    <i className="fa-solid fa-user-plus" aria-hidden="true"></i>
                    <span>
                      Crear cliente <strong>“{texto.trim()}”</strong>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="nombre">{o.nombre}</span>
                    <span className={`saldo ${o.saldo > 0 ? "debe" : ""}`}>
                      {o.saldo > 0 ? `debe ${pesos(o.saldo)}` : "al día"}
                      {o.limite != null && ` · límite ${pesos(o.limite)}`}
                    </span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
        <p className="fiado-ayuda">
          <kbd>↑</kbd> <kbd>↓</kbd> elegir · <kbd>Enter</kbd> anotar · <kbd>Esc</kbd> cancelar
        </p>
      </Modal.Body>
    </Modal>
  );
}
