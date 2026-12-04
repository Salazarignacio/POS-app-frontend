import { pesos } from "../../api/medios";
import { formatearDiferencia } from "../../api/peso";
import { plural } from "../../api/stock";

/** Resultado de un conteo: faltantes y sobrantes en unidades y en pesos (a precio de venta). */
export default function ResultadoConteo({ conteo }) {
  const diferencias = (conteo.detalle || []).filter((m) => m.cantidad !== 0);
  const justos = (conteo.detalle || []).length - diferencias.length;

  return (
    <div className="stock-resultado">
      <div className="historial-resumen">
        <div className={`historial-dato ${conteo.unidadesFaltantes > 0 ? "principal falta" : ""}`}>
          <span>Faltante</span>
          <strong>{pesos(conteo.montoFaltante)}</strong>
          <small>{plural(conteo.unidadesFaltantes, "unidad", "unidades")}</small>
        </div>
        <div className="historial-dato">
          <span>Sobrante</span>
          <strong>{pesos(conteo.montoSobrante)}</strong>
          <small>{plural(conteo.unidadesSobrantes, "unidad", "unidades")}</small>
        </div>
        <div className="historial-dato">
          <span>Productos contados</span>
          <strong>{conteo.productos}</strong>
          <small>{justos === 1 ? "1 coincide" : `${justos} coinciden`}</small>
        </div>
      </div>

      {diferencias.length === 0 ? (
        <p className="stock-vacio justo">Todo lo contado coincide con el sistema.</p>
      ) : (
        <table className="stock-tabla">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="num">Sistema</th>
              <th className="num">Contado</th>
              <th className="num">Diferencia</th>
              <th className="num">En pesos</th>
            </tr>
          </thead>
          <tbody>
            {diferencias.map((m) => (
              <tr key={m.id ?? m.productoId}>
                <td>
                  {m.articulo}
                  <small>{m.codigo}</small>
                </td>
                <td className="num">{m.stockAntes}</td>
                <td className="num">{m.stockDespues}</td>
                <td className={`num ${m.cantidad < 0 ? "falta" : "sobra"}`}>
                  {formatearDiferencia(m.cantidad)}
                </td>
                <td className={`num ${m.cantidad < 0 ? "falta" : "sobra"}`}>
                  {pesos(Math.abs(m.cantidad) * (m.precioAntes || 0))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="caja-ayuda">
        El stock de lo contado ya quedó corregido. Los montos son a precio de venta.
      </p>
    </div>
  );
}
