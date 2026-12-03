import { pesos } from "../api/medios";
import { useCaja } from "../context/caja";
import useSesion from "../context/useSesion";
import "../style/Caja.css";

/** Estado de la caja del usuario, arriba del ticket: abierta (con el efectivo esperado) o cerrada. */
export default function CajaBarra() {
  const sesion = useSesion();
  const { caja, verCaja, abrirCaja } = useCaja();
  if (!sesion || caja === undefined) return null;

  if (!caja) {
    return (
      <div className="caja-barra cerrada">
        <span>
          <i className="fa-solid fa-cash-register me-2" aria-hidden="true"></i>Caja cerrada
        </span>
        <button type="button" className="btn btn-sm caja-btn-principal" onClick={abrirCaja}>
          Abrir caja
        </button>
      </div>
    );
  }

  return (
    <button type="button" className="caja-barra abierta" onClick={verCaja} title="Ver la caja, registrar un retiro o cerrarla">
      <span>
        <i className="fa-solid fa-cash-register me-2" aria-hidden="true"></i>
        Caja abierta {caja.apertura?.slice(11, 16)}
      </span>
      {/* Un cajero no ve cuánto efectivo debería haber (cierre ciego) */}
      {!caja.ciego && (
        <span className="caja-barra-dato">
          Efectivo <strong className="num">{pesos(caja.efectivoEsperado)}</strong>
        </span>
      )}
    </button>
  );
}
