import { Button } from "react-bootstrap";

export default function VentasPage({
  props,
  eliminarProducto,
  actualizarCantidad,
  actualizarPrecio,
  focusFirstInput
}) {

  return (
    <div className="ventas-list">
      {props.map((a) => (
        <div key={a.codigo} className="carrito-container">
          <div>{a.articulo}</div>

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
          </div>

          <div className="sell-input-subtotal">
            ${(a.precio * a.cantidad).toLocaleString("es-AR")}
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
