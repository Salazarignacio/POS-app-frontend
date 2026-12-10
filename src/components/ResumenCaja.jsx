import { nombreMedio, pesos } from "../api/medios";
import { formatearCantidad } from "../api/peso";

const hora = (fecha) => (fecha ? fecha.slice(11, 16) : "");

/** Retiros e ingresos del turno (con quién autorizó cada retiro). */
function Movimientos({ movimientos }) {
  if (!movimientos?.length) return null;
  return (
    <ul className="caja-movimientos">
      {movimientos.map((m) => (
        <li key={m.id}>
          <span className="hora">{hora(m.fecha)}</span>
          <span className={`tipo ${m.tipo === "RETIRO" ? "retiro" : "ingreso"}`}>
            {m.tipo === "RETIRO" ? "Retiro" : "Ingreso"}
          </span>
          <span className="nota">
            {m.nota || ""}
            {m.autorizadoPor && <small className="ms-1 opacity-75">(autorizó {m.autorizadoPor})</small>}
          </span>
          <span className="num">{pesos(m.monto)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Resumen de una caja: ventas por medio de pago, cobros de fiado, movimientos y efectivo esperado.
 * Si la caja viene "a ciegas" (la de un cajero), solo muestra lo que el cajero cargó: sin totales ni esperado.
 */
export default function ResumenCaja({ caja, mostrarMovimientos = true }) {
  if (caja.ciego) {
    return (
      <div className="caja-resumen">
        <table className="caja-tabla">
          <tbody>
            <tr>
              <td>Efectivo inicial</td>
              <td className="num">{pesos(caja.montoInicial)}</td>
            </tr>
            <tr>
              <td>Ventas del turno</td>
              <td className="num">{caja.cantidadVentas}</td>
            </tr>
            {caja.montoContado != null && (
              <tr>
                <td>Contado al cerrar</td>
                <td className="num">{pesos(caja.montoContado)}</td>
              </tr>
            )}
          </tbody>
        </table>
        {caja.montoContado == null && (
          <p className="caja-ciega mt-3">
            Al cerrar, contá el efectivo del cajón y escribí el total. La diferencia con lo vendido la ve el administrador.
          </p>
        )}
        {mostrarMovimientos && <Movimientos movimientos={caja.movimientos} />}
      </div>
    );
  }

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
            <td>{caja.montoDeclarado != null ? "Inicial (fondo de caja)" : "Inicial"}</td>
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
          {(caja.cantidadAnulaciones > 0 || caja.ventasAutorizadas > 0 || !!caja.diferenciaApertura) && (
            <>
              <tr className="titulo">
                <td colSpan={2}>Para revisar</td>
              </tr>
              {!!caja.diferenciaApertura && (
                <tr className="caja-alerta">
                  <td>
                    Al abrir contó {pesos(caja.montoDeclarado)}:{" "}
                    {caja.diferenciaApertura < 0 ? "faltaban" : "sobraban"}
                  </td>
                  <td className="num">{pesos(Math.abs(caja.diferenciaApertura))}</td>
                </tr>
              )}
              {caja.cantidadAnulaciones > 0 && (
                <tr className="caja-alerta">
                  <td>Anulado sin cobrar · {caja.cantidadAnulaciones}</td>
                  <td className="num">{pesos(caja.montoAnulado)}</td>
                </tr>
              )}
              {caja.ventasAutorizadas > 0 && (
                <tr className="caja-alerta">
                  <td colSpan={2}>Ventas con precio rebajado o descuento autorizado · {caja.ventasAutorizadas}</td>
                </tr>
              )}
            </>
          )}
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

      {mostrarMovimientos && <Movimientos movimientos={caja.movimientos} />}
      {mostrarMovimientos && caja.anulaciones?.length > 0 && (
        <ul className="caja-anulaciones" aria-label="Anulaciones">
          {caja.anulaciones.map((a) => (
            <li key={a.id}>
              <span className="hora">{hora(a.fecha)}</span>
              <span className="tipo">{a.tipo === "CANCELADA" ? "Cancelada" : "Sacado"}</span>
              <span>
                {formatearCantidad(a.cantidad, false)} × {a.articulo}
              </span>
              <span className="num">{pesos(a.monto)}</span>
            </li>
          ))}
        </ul>
      )}
      {caja.nota && <p className="caja-ayuda mt-2">Nota: {caja.nota}</p>}
    </div>
  );
}
