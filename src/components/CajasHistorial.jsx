import { useCallback, useEffect, useState } from "react";
import { Spinner } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { cerrarCajaDe, getCajas } from "../api/CajaService";
import { leerMonto, pesos } from "../api/medios";
import ResumenCaja from "./ResumenCaja";
import { permitido } from "../api/http";
import useSesion from "../context/useSesion";
import "../style/Caja.css";

const fechaHora = (f) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)} ${f.slice(11, 16)}` : "");

function Diferencia({ caja }) {
  if (caja.cierre == null) return <span className="cajas-estado abierta">Abierta</span>;
  const d = caja.diferencia ?? 0;
  // Si al abrir contó distinto del fondo de caja, se avisa aunque haya cerrado justa
  const apertura = caja.diferenciaApertura ? (
    <i className="fa-solid fa-triangle-exclamation falta ms-1" title="Al abrir contó distinto del fondo de caja"></i>
  ) : null;
  if (d === 0) return <span className="justo">Justa{apertura}</span>;
  return (
    <span className={d < 0 ? "falta" : "sobra"}>
      {d < 0 ? `Faltan ${pesos(-d)}` : `Sobran ${pesos(d)}`}
      {apertura}
    </span>
  );
}

/** Cajas (turnos) del período (para quien tiene el permiso CAJAS_VER): quién, cuándo, cuánto y si cerró justa. */
export default function CajasHistorial({ desde, hasta }) {
  const [cajas, setCajas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [abierta, setAbierta] = useState(null);
  const [cerrando, setCerrando] = useState(null); // id de la caja que se está cerrando
  const cerrarOtras = permitido(useSesion(), "CAJA_CERRAR_OTRA");
  const [contado, setContado] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      setCajas(await getCajas(desde, hasta));
    } catch (e) {
      setError(e.message);
      setCajas([]);
    } finally {
      setCargando(false);
    }
  }, [desde, hasta]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const cerrar = async (e, caja) => {
    e.preventDefault();
    const valor = leerMonto(contado);
    if (!(valor >= 0)) {
      toast.error("Escribí cuánto efectivo había en la caja");
      return;
    }
    try {
      const cerrada = await cerrarCajaDe(caja.id, valor, "Cerrada desde el historial de cajas");
      setCajas((lista) => lista.map((c) => (c.id === caja.id ? cerrada : c)));
      setCerrando(null);
      setContado("");
      toast.success(`Caja de ${caja.usuario} cerrada`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (cargando) {
    return (
      <div className="historial-vacio">
        <Spinner animation="border" className="custom-spinner" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="historial-vacio">
        <p className="mb-2">{error}</p>
        <button type="button" className="historial-btn" onClick={cargar}>
          Reintentar
        </button>
      </div>
    );
  }
  if (cajas.length === 0) {
    return (
      <div className="historial-vacio">
        <i className="fa-solid fa-cash-register fa-2x mb-3 opacity-50"></i>
        <p className="fw-bold mb-1">No hay cajas en este período</p>
        <p className="small opacity-75 mb-0">Cada cajero abre su caja al cobrar la primera venta del turno.</p>
      </div>
    );
  }

  return (
    <ul className="cajas-lista">
      {cajas.map((c) => (
        <li key={c.id} className={abierta === c.id ? "abierta" : ""}>
          <button type="button" className="cajas-fila" aria-expanded={abierta === c.id} onClick={() => setAbierta(abierta === c.id ? null : c.id)}>
            <span className="usuario">{c.usuario}</span>
            <span className="horario">
              {fechaHora(c.apertura)}
              {c.cierre && ` → ${c.cierre.slice(11, 16)}`}
            </span>
            <span className="num">{pesos(c.totalVentas)}</span>
            <span className="dif">
              <Diferencia caja={c} />
            </span>
            <i className={`fa-solid fa-chevron-${abierta === c.id ? "up" : "down"} flecha`} aria-hidden="true"></i>
          </button>
          {abierta === c.id && (
            <div className="cajas-detalle">
              <ResumenCaja caja={c} />
              {c.cerradoPor && c.cerradoPor !== c.usuario && (
                <p className="caja-ayuda mt-2">Cerrada por {c.cerradoPor}</p>
              )}
              {c.cierre == null && cerrarOtras &&
                (cerrando === c.id ? (
                  <form className="caja-form" onSubmit={(e) => cerrar(e, c)}>
                    <label className="caja-label" htmlFor={`contado-${c.id}`}>Efectivo contado en esa caja</label>
                    <div className="caja-campos">
                      <div className="caja-con-signo">
                        <span>$</span>
                        <input id={`contado-${c.id}`} autoFocus inputMode="decimal" value={contado} onChange={(e) => setContado(e.target.value)} />
                      </div>
                      <div className="caja-acciones mt-0">
                        <button type="button" className="btn btn-outline-secondary" onClick={() => setCerrando(null)}>
                          Cancelar
                        </button>
                        <button type="submit" className="btn caja-btn-principal" disabled={contado === ""}>
                          Cerrar caja
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    className="btn btn-outline-secondary mt-3"
                    onClick={() => {
                      setCerrando(c.id);
                      setContado("");
                    }}
                  >
                    Cerrar esta caja
                  </button>
                ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
