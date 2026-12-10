import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { getFondoCaja, guardarFondoCaja } from "../api/CajaService";
import { leerMonto, pesos } from "../api/medios";
import { esAdmin } from "../api/http";
import useSesion from "../context/useSesion";
import "../style/Caja.css";

/**
 * Fondo de caja (solo el administrador): el efectivo que queda en el cajón para el cambio al empezar cada turno.
 * Con fondo, la caja se calcula desde el fondo y no desde lo que declara el cajero al abrir: declarar menos
 * para quedarse con la diferencia aparece como faltante. Si al abrir contó otra cosa, se marca en esa caja.
 */
export default function FondoCaja() {
  const admin = esAdmin(useSesion());
  const [fondo, setFondo] = useState(undefined); // undefined: cargando; null: sin fondo
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState("");

  useEffect(() => {
    if (!admin) return;
    getFondoCaja()
      .then(setFondo)
      .catch(() => setFondo(undefined));
  }, [admin]);

  if (!admin || fondo === undefined) return null;

  const guardar = async (e) => {
    e.preventDefault();
    const monto = valor.trim() === "" ? null : leerMonto(valor);
    if (monto !== null && !(monto >= 0)) {
      toast.error("Escribí un monto válido, o dejalo vacío para no usar fondo de caja");
      return;
    }
    try {
      setFondo(await guardarFondoCaja(monto));
      setEditando(false);
      toast.success(monto === null ? "Sin fondo de caja" : `Fondo de caja: ${pesos(monto)}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (editando) {
    return (
      <form className="fondo-caja" onSubmit={guardar}>
        <label className="caja-label mb-0" htmlFor="fondo-caja">Fondo de caja</label>
        <div className="caja-con-signo">
          <span>$</span>
          <input id="fondo-caja" autoFocus inputMode="decimal" placeholder="sin fondo" value={valor} onChange={(e) => setValor(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-sm caja-btn-principal">Guardar</button>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setEditando(false)}>Cancelar</button>
        <small className="caja-ayuda w-100 mb-0">
          El cambio que queda en el cajón para empezar cada turno. Vale para las cajas que se abran desde ahora.
        </small>
      </form>
    );
  }

  return (
    <div className={`fondo-caja ${fondo == null ? "sin-fondo" : ""}`}>
      <span>
        <i className="fa-solid fa-coins me-2" aria-hidden="true"></i>
        {fondo == null ? (
          <>
            <strong>Sin fondo de caja:</strong> la caja se calcula con lo que declara el cajero al abrir, y podría
            declarar menos de lo que hay.
          </>
        ) : (
          <>
            Fondo de caja: <strong>{pesos(fondo)}</strong>. Si al abrir alguien cuenta otra cosa, queda marcado en su caja.
          </>
        )}
      </span>
      <button
        type="button"
        className="btn btn-sm btn-outline-secondary"
        onClick={() => {
          setValor(fondo == null ? "" : String(fondo));
          setEditando(true);
        }}
      >
        {fondo == null ? "Fijar fondo" : "Cambiar"}
      </button>
    </div>
  );
}
