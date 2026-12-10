import { useEffect, useState } from "react";
import { Spinner } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { getConciliacion, guardarReal } from "../api/ConciliacionService";
import { leerMonto, nombreMedio, pesos } from "../api/medios";
import { esAdmin } from "../api/http";
import useSesion from "../context/useSesion";
import "../style/Historial.css";

const DONDE = {
  DEBITO: "el posnet (cierre de lote) o la app del procesador",
  CREDITO: "el posnet (cierre de lote) o la app del procesador",
  QR: "la billetera (Mercado Pago u otra), cobros del día",
  TRANSFERENCIA: "el home banking o la billetera, transferencias recibidas",
};

/**
 * Conciliación de un día: por cada medio que no es efectivo, lo registrado en el sistema y lo que dice el posnet o
 * la billetera. Si alguien cobra en efectivo y lo marca como tarjeta para quedarse los billetes, su caja cierra
 * justa, pero acá el sistema dice más de lo que entró: la diferencia aparece como faltante.
 */
export default function Conciliacion({ fecha }) {
  const admin = esAdmin(useSesion());
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null); // { fecha, mensaje }
  const [abiertos, setAbiertos] = useState(() => new Set());

  useEffect(() => {
    let vigente = true;
    getConciliacion(fecha)
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError({ fecha, mensaje: e.message }));
    return () => {
      vigente = false;
    };
  }, [fecha]);

  const alternar = (medio) =>
    setAbiertos((s) => {
      const n = new Set(s);
      if (n.has(medio)) n.delete(medio);
      else n.add(medio);
      return n;
    });

  if (error?.fecha === fecha) return <div className="historial-vacio">{error.mensaje}</div>;
  if (datos?.fecha !== fecha) return <div className="historial-vacio"><Spinner size="sm" /> Cargando…</div>;

  return (
    <section className="conciliacion" aria-label="Conciliación de tarjetas, QR y transferencias">
      <p className="conciliacion-ayuda">
        {admin
          ? "Escribí lo que te muestra el posnet o la billetera para este día. Si el sistema dice más de lo que entró, alguien pudo cobrar en efectivo y registrarlo como otro medio."
          : "Lo registrado en el sistema por medio de pago. El administrador lo compara con el posnet y la billetera."}
      </p>
      <ul className="cajas-lista">
        {datos.medios.map((m) => (
          <li key={m.medio}>
            <div className="conciliacion-fila">
              <button type="button" className="conciliacion-medio" onClick={() => alternar(m.medio)} aria-expanded={abiertos.has(m.medio)}>
                <i className={`fa-solid fa-chevron-${abiertos.has(m.medio) ? "down" : "right"} me-2`} aria-hidden="true"></i>
                <strong>{nombreMedio(m.medio)}</strong>
                <span className="cant">{m.cantidad} {m.cantidad === 1 ? "cobro" : "cobros"}</span>
              </button>
              <div className="conciliacion-monto">
                <span>Sistema</span>
                <strong className="num">{pesos(m.sistema)}</strong>
              </div>
              <MontoReal key={`${fecha}-${m.medio}-${m.real}`} medio={m} fecha={fecha} admin={admin} onGuardado={setDatos} />
              <div className="conciliacion-monto">
                <span>Diferencia</span>
                <Diferencia valor={m.diferencia} />
              </div>
            </div>
            {abiertos.has(m.medio) && <Operaciones medio={m} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Diferencia({ valor }) {
  if (valor == null) return <strong className="sin-dato">—</strong>;
  if (valor === 0) return <strong className="justo">Coincide</strong>;
  // Diferencia = real − sistema: negativa es que el sistema dice más de lo que entró
  return valor < 0 ? (
    <strong className="falta">Faltan {pesos(-valor)}</strong>
  ) : (
    <strong className="sobra">Sobran {pesos(valor)}</strong>
  );
}

function MontoReal({ medio, fecha, admin, onGuardado }) {
  const [valor, setValor] = useState(medio.real == null ? "" : String(medio.real));
  const [guardando, setGuardando] = useState(false);

  if (!admin) {
    return (
      <div className="conciliacion-monto">
        <span>Posnet / billetera</span>
        <strong className="num">{medio.real == null ? "—" : pesos(medio.real)}</strong>
      </div>
    );
  }

  const guardar = async (e) => {
    e.preventDefault();
    const monto = valor.trim() === "" ? null : leerMonto(valor);
    if (monto !== null && !(monto >= 0)) {
      toast.error("Escribí un monto válido, o dejalo vacío");
      return;
    }
    if (monto === medio.real) return;
    setGuardando(true);
    try {
      onGuardado(await guardarReal(fecha, medio.medio, monto));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="conciliacion-monto" onSubmit={guardar} title={`Según ${DONDE[medio.medio]}`}>
      <label htmlFor={`real-${medio.medio}`}>Posnet / billetera</label>
      <div className="caja-con-signo">
        <span>$</span>
        <input
          id={`real-${medio.medio}`}
          inputMode="decimal"
          placeholder="sin cargar"
          value={valor}
          disabled={guardando}
          onChange={(e) => setValor(e.target.value)}
          onBlur={guardar}
        />
      </div>
    </form>
  );
}

function Operaciones({ medio }) {
  if (medio.operaciones.length === 0) return <p className="conciliacion-vacio">Sin cobros con este medio.</p>;
  return (
    <div className="conciliacion-detalle">
      {medio.sinOperacion > 0 && (
        <p className="conciliacion-aviso">
          {medio.sinOperacion === 1 ? "1 venta no tiene" : `${medio.sinOperacion} ventas no tienen`} número de operación:
          son las primeras para revisar si no aparecen en el posnet o la billetera.
        </p>
      )}
      <table className="conciliacion-tabla">
        <thead>
          <tr>
            <th>Hora</th>
            <th>Qué</th>
            <th>Cajero</th>
            <th>N.º de operación</th>
            <th className="num">Monto</th>
          </tr>
        </thead>
        <tbody>
          {medio.operaciones.map((o) => (
            <tr key={`${o.tipo}-${o.id}`} className={o.tipo === "VENTA" && !o.operacion ? "sin-numero" : ""}>
              <td className="num">{o.fecha.slice(11, 16)}</td>
              <td>{o.tipo === "VENTA" ? `Venta #${o.id}` : `Pago de fiado${o.cliente ? ` · ${o.cliente}` : ""}`}</td>
              <td>{o.usuario || "—"}</td>
              <td>{o.operacion || (o.tipo === "VENTA" ? "sin número" : "—")}</td>
              <td className="num">{pesos(o.monto)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
