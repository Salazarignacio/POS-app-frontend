import { useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { guardarNegocio } from "../api/NegocioService";
import { CONDICIONES_EMISOR, cuitValido, getEstadoFacturacion } from "../api/FacturacionService";
import useNegocio from "../context/useNegocio";

const CAMPOS = [
  { clave: "nombre", etiqueta: "Nombre del negocio", max: 80, ayuda: "Va arriba en el ticket y en las etiquetas de precio." },
  { clave: "direccion", etiqueta: "Dirección", max: 150, ayuda: "Opcional. Si la dejás vacía, no se imprime." },
  { clave: "telefono", etiqueta: "Teléfono", max: 50, ayuda: "Opcional. Si lo dejás vacío, no se imprime." },
];

/** Qué falta en los datos fiscales para poder facturar, o "". */
function errorFiscal(d) {
  if (d.cuit && !cuitValido(d.cuit)) return "El CUIT no es válido: revisá los números";
  if (!d.facturacion) return "";
  if (!d.razonSocial.trim()) return "Para facturar falta la razón social";
  if (!d.cuit) return "Para facturar falta el CUIT";
  if (!d.condicionIva) return "Para facturar falta la condición frente al IVA";
  if (!d.inicioActividades) return "Para facturar falta la fecha de inicio de actividades";
  const pv = Number(d.puntoVenta);
  if (!Number.isInteger(pv) || pv < 1 || pv > 99998) return "Para facturar falta el punto de venta (el número que diste de alta en ARCA)";
  return "";
}

// Datos del negocio que se imprimen en el ticket y, si factura, los fiscales (solo administradores).
export default function NegocioModal({ show, onHide }) {
  const actual = useNegocio();
  const [datos, setDatos] = useState(actual);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const inputNombre = useRef(null);
  const [estado, setEstado] = useState(null);
  const [probando, setProbando] = useState(false);

  const cambiar = (clave, valor) => {
    setDatos({ ...datos, [clave]: valor });
    setError("");
  };

  const probar = async () => {
    setProbando(true);
    try {
      setEstado(await getEstadoFacturacion(true));
    } catch (err) {
      setEstado({ error: err.message });
    } finally {
      setProbando(false);
    }
  };

  const alAbrir = () => {
    setDatos(actual);
    setError("");
    setEstado(null);
    inputNombre.current?.focus();
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (guardando) return;
    if (!datos.nombre.trim()) {
      setError("Escribí el nombre del negocio");
      return;
    }
    const falta = errorFiscal(datos);
    if (falta) {
      setError(falta);
      return;
    }
    setGuardando(true);
    try {
      // Vacío = sin dato
      const vacioANull = (v) => (typeof v === "string" && !v.trim() ? null : v);
      await guardarNegocio({
        ...datos,
        cuit: datos.cuit ? datos.cuit.replace(/\D/g, "") : null,
        razonSocial: vacioANull(datos.razonSocial),
        condicionIva: vacioANull(datos.condicionIva),
        ingresosBrutos: vacioANull(datos.ingresosBrutos),
        inicioActividades: vacioANull(datos.inicioActividades),
        puntoVenta: datos.puntoVenta ? Number(datos.puntoVenta) : null,
      });
      toast.success("Datos del negocio guardados");
      onHide();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered scrollable onEntered={alAbrir}>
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
                onChange={(e) => cambiar(clave, e.target.value)}
              />
              <small className="sesion-ayuda">{ayuda}</small>
            </div>
          ))}

          <fieldset className="negocio-fiscal">
            <legend>Factura electrónica (ARCA)</legend>
            <label className="negocio-check">
              <input type="checkbox" checked={datos.facturacion} onChange={(e) => cambiar("facturacion", e.target.checked)} />
              Emitir facturas al cobrar
            </label>
            <small className="sesion-ayuda d-block mb-2">
              Por defecto sale factura a consumidor final; al cobrar se puede elegir con CUIT o sin factura.
            </small>
            <div className="negocio-fiscal-grilla">
              <div>
                <label className="form-label" htmlFor="negocio-razon">Razón social</label>
                <input id="negocio-razon" className="form-control" maxLength={150} autoComplete="off"
                  value={datos.razonSocial} onChange={(e) => cambiar("razonSocial", e.target.value)} />
              </div>
              <div>
                <label className="form-label" htmlFor="negocio-cuit">CUIT</label>
                <input id="negocio-cuit" className="form-control" inputMode="numeric" maxLength={13} autoComplete="off"
                  placeholder="20-12345678-9" value={datos.cuit} onChange={(e) => cambiar("cuit", e.target.value)} />
              </div>
              <div>
                <label className="form-label" htmlFor="negocio-condicion">Condición frente al IVA</label>
                <select id="negocio-condicion" className="form-select" value={datos.condicionIva}
                  onChange={(e) => cambiar("condicionIva", e.target.value)}>
                  <option value="">Elegí…</option>
                  {CONDICIONES_EMISOR.map((c) => (
                    <option key={c.valor} value={c.valor}>{c.texto}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label" htmlFor="negocio-pv">Punto de venta</label>
                <input id="negocio-pv" className="form-control" type="number" min={1} max={99998}
                  value={datos.puntoVenta ?? ""} onChange={(e) => cambiar("puntoVenta", e.target.value)} />
              </div>
              <div>
                <label className="form-label" htmlFor="negocio-iibb">Ingresos Brutos</label>
                <input id="negocio-iibb" className="form-control" maxLength={30} autoComplete="off" placeholder="Opcional"
                  value={datos.ingresosBrutos} onChange={(e) => cambiar("ingresosBrutos", e.target.value)} />
              </div>
              <div>
                <label className="form-label" htmlFor="negocio-inicio">Inicio de actividades</label>
                <input id="negocio-inicio" className="form-control" type="date"
                  value={datos.inicioActividades} onChange={(e) => cambiar("inicioActividades", e.target.value)} />
              </div>
            </div>
            <small className="sesion-ayuda d-block mt-2">
              El punto de venta tiene que estar dado de alta en ARCA como &quot;Factura electrónica - Web services&quot;.
            </small>

            <div className="negocio-estado">
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={probar} disabled={probando}>
                {probando ? "Probando..." : "Probar conexión con ARCA"}
              </button>
              {estado &&
                (estado.error ? (
                  <p className="sesion-error mb-0">{estado.error}</p>
                ) : (
                  <ul>
                    <li>Ambiente: {estado.produccion ? "producción (facturas reales)" : "homologación (de prueba)"}</li>
                    <li>Certificado: {estado.certificado ? "cargado" : "falta configurarlo en el servidor"}</li>
                    <li>Servidores de ARCA: {estado.servidores ?? "sin respuesta"}</li>
                    {(estado.pendientes > 0 || estado.rechazados > 0) && (
                      <li>
                        {estado.pendientes} pendientes · {estado.rechazados} rechazadas (revisalas en el Historial)
                      </li>
                    )}
                  </ul>
                ))}
            </div>
          </fieldset>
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
