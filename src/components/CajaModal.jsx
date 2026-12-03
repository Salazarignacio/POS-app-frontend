import { useState } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { cerrarCaja, getCajaActual, movimientoCaja } from "../api/CajaService";
import { AUTORIZACION_REQUERIDA } from "../api/control";
import { leerMonto, pesos } from "../api/medios";
import ResumenCaja from "./ResumenCaja";
import "../style/Caja.css";

/**
 * Panel de la caja del usuario: resumen del turno, retiros e ingresos de efectivo y cierre.
 * Al cerrar muestra el resultado (faltante o sobrante) antes de volver.
 *
 * Un cajero ve su caja "a ciegas" (caja.ciego): cuenta el efectivo sin saber cuánto debería haber,
 * y la diferencia la ve el administrador. Para retirar efectivo necesita que un administrador autorice.
 */
export default function CajaModal({ show, caja, onHide, onCambio, pedirAutorizacion }) {
  const [modo, setModo] = useState("resumen"); // resumen | movimiento | cierre
  const [tipo, setTipo] = useState("RETIRO");
  const [monto, setMonto] = useState("");
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [cerrada, setCerrada] = useState(null); // caja recién cerrada, para mostrar el resultado

  const limpiar = () => {
    setModo("resumen");
    setMonto("");
    setNota("");
  };

  const alEntrar = async () => {
    limpiar();
    setCerrada(null);
    // Datos frescos: otras ventas pudieron entrar desde que se cargó
    try {
      onCambio(await getCajaActual());
    } catch {
      /* se muestra lo que ya había */
    }
  };

  const alSalir = () => {
    setCerrada(null);
    onHide();
  };

  const valor = leerMonto(monto);
  const ciega = !!caja?.ciego;
  const diferencia = caja && !ciega && valor >= 0 ? Math.round((valor - caja.efectivoEsperado) * 100) / 100 : null;

  const registrarMovimiento = async (e) => {
    e.preventDefault();
    if (!(valor > 0)) {
      toast.error("Escribí el monto");
      return;
    }
    setGuardando(true);
    try {
      let actualizada;
      try {
        actualizada = await movimientoCaja(tipo, valor, nota.trim());
      } catch (err) {
        if (err.codigo !== AUTORIZACION_REQUERIDA) throw err;
        const autorizacion = await pedirAutorizacion(err.message);
        actualizada = await movimientoCaja(tipo, valor, nota.trim(), autorizacion);
      }
      onCambio(actualizada);
      toast.success(`${tipo === "RETIRO" ? "Retiro" : "Ingreso"} de ${pesos(valor)} registrado`);
      limpiar();
    } catch (err) {
      if (err.message !== "Sin autorización") toast.error(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const cerrar = async (e) => {
    e.preventDefault();
    if (!(valor >= 0)) {
      toast.error("Escribí cuánto efectivo contaste");
      return;
    }
    setGuardando(true);
    try {
      const resultado = await cerrarCaja(valor, nota.trim());
      setCerrada(resultado);
      onCambio(null);
      limpiar();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const titulo = cerrada ? "Caja cerrada" : "Caja";
  const mostrada = cerrada || caja;

  return (
    <Modal show={show} onHide={alSalir} onEnter={alEntrar} centered size="lg" scrollable>
      <Modal.Header closeButton>
        <Modal.Title className="caja-titulo">
          {titulo}
          {mostrada && (
            <small className="caja-subtitulo">
              {mostrada.usuario} · abierta {mostrada.apertura?.slice(11, 16)}
              {mostrada.cierre && ` · cerrada ${mostrada.cierre.slice(11, 16)}`}
            </small>
          )}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {!mostrada ? (
          <p className="caja-ayuda">No tenés la caja abierta. Se abre sola cuando vas a cobrar la primera venta.</p>
        ) : (
          <>
            {cerrada?.ciego && (
              <div className="caja-resultado">
                Contaste {pesos(cerrada.montoContado)}. El administrador revisa si coincide con lo vendido.
              </div>
            )}
            {cerrada && !cerrada.ciego && (
              <div className={`caja-resultado ${cerrada.diferencia < 0 ? "falta" : cerrada.diferencia > 0 ? "sobra" : "justo"}`}>
                {cerrada.diferencia === 0
                  ? "La caja cerró justa."
                  : cerrada.diferencia < 0
                    ? `Faltan ${pesos(-cerrada.diferencia)} de efectivo.`
                    : `Sobran ${pesos(cerrada.diferencia)} de efectivo.`}
              </div>
            )}
            <ResumenCaja caja={mostrada} />

            {!cerrada && modo === "movimiento" && (
              <form className="caja-form" onSubmit={registrarMovimiento}>
                <div className="caja-tipos" role="group" aria-label="Tipo de movimiento">
                  <button
                    type="button"
                    className={`btn ${tipo === "RETIRO" ? "caja-btn-principal" : "btn-outline-secondary"}`}
                    onClick={() => setTipo("RETIRO")}
                  >
                    Retiro (sale plata){ciega && <i className="fa-solid fa-user-shield ms-2" title="Necesita autorización de un administrador"></i>}
                  </button>
                  <button
                    type="button"
                    className={`btn ${tipo === "INGRESO" ? "caja-btn-principal" : "btn-outline-secondary"}`}
                    onClick={() => setTipo("INGRESO")}
                  >
                    Ingreso (entra plata)
                  </button>
                </div>
                <div className="caja-campos">
                  <div className="caja-con-signo">
                    <span>$</span>
                    <input
                      autoFocus
                      inputMode="decimal"
                      aria-label="Monto"
                      placeholder="Monto"
                      value={monto}
                      onChange={(e) => setMonto(e.target.value)}
                    />
                  </div>
                  <input
                    className="form-control"
                    placeholder={tipo === "RETIRO" ? "Motivo (ej: pago a proveedor Coca)" : "Motivo (ej: cambio)"}
                    aria-label="Motivo"
                    maxLength={200}
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                  />
                </div>
                <div className="caja-acciones">
                  <button type="button" className="btn btn-outline-secondary" onClick={limpiar}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn caja-btn-principal" disabled={guardando}>
                    Registrar
                  </button>
                </div>
              </form>
            )}

            {!cerrada && modo === "cierre" && (
              <form className="caja-form" onSubmit={cerrar}>
                <label className="caja-label" htmlFor="caja-contado">
                  Contá el efectivo de la caja y escribí el total
                </label>
                {ciega && (
                  <p className="caja-ayuda">Contá con cuidado: después de cerrar no se puede corregir.</p>
                )}
                <div className="caja-campos">
                  <div className="caja-con-signo">
                    <span>$</span>
                    <input
                      id="caja-contado"
                      autoFocus
                      inputMode="decimal"
                      value={monto}
                      onChange={(e) => setMonto(e.target.value)}
                    />
                  </div>
                  <input
                    className="form-control"
                    placeholder="Nota (opcional)"
                    aria-label="Nota"
                    maxLength={200}
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                  />
                </div>
                {diferencia !== null && monto !== "" && (
                  <p className={`caja-diferencia ${diferencia < 0 ? "falta" : diferencia > 0 ? "sobra" : "justo"}`}>
                    {diferencia === 0
                      ? "Justo: coincide con lo esperado."
                      : diferencia < 0
                        ? `Faltan ${pesos(-diferencia)}`
                        : `Sobran ${pesos(diferencia)}`}
                  </p>
                )}
                <div className="caja-acciones">
                  <button type="button" className="btn btn-outline-secondary" onClick={limpiar}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn caja-btn-principal" disabled={guardando || monto === ""}>
                    {guardando ? "Cerrando..." : "Cerrar caja"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </Modal.Body>
      {caja && !cerrada && modo === "resumen" && (
        <Modal.Footer>
          <button type="button" className="btn btn-outline-secondary" onClick={() => setModo("movimiento")}>
            <i className="fa-solid fa-right-left me-2"></i>Retiro / ingreso
          </button>
          <button type="button" className="btn caja-btn-principal" onClick={() => setModo("cierre")}>
            <i className="fa-solid fa-lock me-2"></i>Cerrar caja
          </button>
        </Modal.Footer>
      )}
      {cerrada && (
        <Modal.Footer>
          <button type="button" className="btn caja-btn-principal" onClick={alSalir}>
            Listo
          </button>
        </Modal.Footer>
      )}
    </Modal>
  );
}
