import { nombreMedio, pesos } from "../api/medios";

const hora = (fecha) => (fecha ? fecha.slice(11, 16) : "");

/** Resumen de una caja: ventas por medio de pago, cobros de fiado, movimientos y efectivo esperado. */
export default function ResumenCaja({ caja, mostrarMovimientos = true }) {
  const medios = Object.entries(caja.ventasPorMedio || {});
  const cobros = Object.entries(caja.cobrosFiadoPorMedio || {});

  return (
    <div className="caja-resumen">
      <table className="caja-tabla">
        <tbody>
          <tr className="titulo">
            <td colSpan={2}>
              Ventas ({caja.cantidadVentas})
            </td>
          </tr>
          {medios.length === 0 && (
            <tr>
              <td className="vacio" colSpan={2}>Todavía no hay ventas</td>
            </tr>
          )}
          {medios.map(([medio, total]) => (
            <tr key={medio} className={medio === "FIADO" ? "fiado" : ""}>
              <td>
                {nombreMedio(medio)}
                <small> · {caja.cantidadPorMedio?.[medio] ?? 0}</small>
              </td>
              <td className="num">{pesos(total)}</td>
            </tr>
          ))}
          <tr className="subtotal">
            <td>Total cobrado</td>
            <td className="num">{pesos(caja.totalVentas)}</td>
          </tr>

          {cobros.length > 0 && (
            <>
              <tr className="titulo">
                <td colSpan={2}>Cobros de fiado</td>
              </tr>
              {cobros.map(([medio, total]) => (
                <tr key={medio}>
                  <td>{nombreMedio(medio)}</td>
                  <td className="num">{pesos(total)}</td>
                </tr>
              ))}
            </>
          )}

          <tr className="titulo">
            <td colSpan={2}>Efectivo en la caja</td>
          </tr>
          <tr>
            <td>Inicial</td>
            <td className="num">{pesos(caja.montoInicial)}</td>
          </tr>
          <tr>
            <td>+ Ventas en efectivo</td>
            <td className="num">{pesos(caja.ventasPorMedio?.EFECTIVO)}</td>
          </tr>
          {caja.cobrosFiadoPorMedio?.EFECTIVO > 0 && (
            <tr>
              <td>+ Cobros de fiado en efectivo</td>
              <td className="num">{pesos(caja.cobrosFiadoPorMedio.EFECTIVO)}</td>
            </tr>
          )}
          {caja.ingresos > 0 && (
            <tr>
              <td>+ Ingresos</td>
              <td className="num">{pesos(caja.ingresos)}</td>
            </tr>
          )}
          {caja.retiros > 0 && (
            <tr>
              <td>− Retiros</td>
              <td className="num">{pesos(caja.retiros)}</td>
            </tr>
          )}
          <tr className="subtotal">
            <td>Debería haber</td>
            <td className="num">{pesos(caja.efectivoEsperado)}</td>
          </tr>
          {caja.montoContado != null && (
            <>
              <tr>
                <td>Contado al cerrar</td>
                <td className="num">{pesos(caja.montoContado)}</td>
              </tr>
              <tr className={`diferencia ${caja.diferencia < 0 ? "falta" : caja.diferencia > 0 ? "sobra" : "justo"}`}>
                <td>{caja.diferencia < 0 ? "Faltante" : caja.diferencia > 0 ? "Sobrante" : "Diferencia"}</td>
                <td className="num">{pesos(Math.abs(caja.diferencia))}</td>
              </tr>
            </>
          )}
        </tbody>
      </table>

      {mostrarMovimientos && caja.movimientos?.length > 0 && (
        <ul className="caja-movimientos">
          {caja.movimientos.map((m) => (
            <li key={m.id}>
              <span className="hora">{hora(m.fecha)}</span>
              <span className={`tipo ${m.tipo === "RETIRO" ? "retiro" : "ingreso"}`}>
                {m.tipo === "RETIRO" ? "Retiro" : "Ingreso"}
              </span>
              <span className="nota">{m.nota || ""}</span>
              <span className="num">{pesos(m.monto)}</span>
            </li>
          ))}
        </ul>
      )}
      {caja.nota && <p className="caja-ayuda mt-2">Nota: {caja.nota}</p>}
    </div>
  );
}
