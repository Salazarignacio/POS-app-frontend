import { useCaja } from "../context/caja";
import useSesion from "../context/useSesion";
import "../style/Caja.css";

/**
 * Estado de la caja del usuario, arriba del ticket: abierta o cerrada.
 * No muestra plata: la pantalla está a la vista de los clientes. El efectivo se ve al tocar la barra.
 */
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
      <span className="caja-barra-accion">
        Ver / cerrar <i className="fa-solid fa-chevron-right ms-1" aria-hidden="true"></i>
      </span>
    </button>
  );
}
