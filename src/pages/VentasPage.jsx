import { Button } from "react-bootstrap";
import { esPesado, formatearCantidad, importe } from "../api/peso";

export default function VentasPage({
  props,
  eliminarProducto,
  actualizarCantidad,
  actualizarPrecio,
  editarPeso,
  focusFirstInput
}) {

  return (
    <div className="ventas-list">
      {props.map((a) => (
        <div key={a.codigo} className="carrito-container">
          <div>
            {a.articulo}
            {esPesado(a) && <span className="carrito-por-kg" title="Se vende por kilo">por kg</span>}
            {a.fueraCatalogo && (
              <span className="carrito-por-kg" title="No está en el catálogo: se cargó a mano">sin cargar</span>
            )}
          </div>

          <div>
            <input
              // Por debajo del precio de lista: al cobrar lo tiene que autorizar un administrador
              className={`sell-input ${a.originalPrecio != null && a.precio < a.originalPrecio ? "carrito-rebajado" : ""}`}
              title={
                a.originalPrecio != null && a.precio < a.originalPrecio
                  ? `Precio de lista $ ${a.originalPrecio.toLocaleString("es-AR")}`
                  : undefined
              }
              type="text"
              value={a.precio ? `$ ${a.precio.toLocaleString("es-AR")}` : ""}
              onChange={(e) => {
                const soloNumeros = e.target.value.replace(/\D/g, "");

                actualizarPrecio(
                  a.codigo,
                  soloNumeros ? Number(soloNumeros) : 0
                );
              }}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Escape") {
                  e.preventDefault();
                  focusFirstInput();
                }
              }}
            />
          </div>

          <div>
            {esPesado(a) ? (
              // El peso se cambia en el cartel de peso (Enter o clic)
              <button
                type="button"
                className="sell-input-cantidad carrito-peso"
                title="Cambiar el peso"
                onClick={() => editarPeso(a)}
              >
                {formatearCantidad(a.cantidad, true)}
              </button>
            ) : (
            <input
              className="sell-input-cantidad"
              type="text"
              inputMode="numeric"
              value={a.cantidad ? a.cantidad.toLocaleString("es-AR") : ""}
              onChange={(e) => {
                const soloNumeros = e.target.value.replace(/\D/g, "");

                actualizarCantidad(
                  a.codigo,
                  soloNumeros ? Math.max(1, Number(soloNumeros)) : 1
                );
              }}
              // Al entrar se selecciona todo: escribir "3" reemplaza la cantidad en vez de dar "13"
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Escape") {
                  e.preventDefault();
                  focusFirstInput();
                }
                if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                  e.preventDefault();
                  actualizarCantidad(a.codigo, Math.max(1, a.cantidad + (e.key === "ArrowUp" ? 1 : -1)));
                  // El nuevo valor deja el cursor al final: se vuelve a seleccionar para que
                  // escribir un número lo reemplace
                  const campo = e.target;
                  setTimeout(() => campo.select(), 0);
                }
              }}
            />
            )}
          </div>

          <div className="sell-input-subtotal">
            ${importe(a.precio, a.cantidad).toLocaleString("es-AR")}
          </div>

          <div>
            <Button
              className="btn-edit"
              onClick={() => {
                eliminarProducto(a.codigo);
                focusFirstInput();
              }}
              tabIndex={-1}
              title="Quitar del carrito"
            >
              <i className="fa-regular fa-trash-can"></i>
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
