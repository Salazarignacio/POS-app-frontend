import { useContext } from "react";
import { destroy } from "../api/ProductoService";
import { Button } from "react-bootstrap";
import { ProductContext } from "../context/ProductContext";
import { permitido } from "../api/http";
import useSesion from "../context/useSesion";


export default function DeleteProductoBDC({ id }) {        
  const { setRenderProducts } = useContext(ProductContext);
  const sesion = useSesion();

  const destroyBD = (id) => {
    const ok = window.confirm("¿Eliminar producto de la BD?");
    if (!ok) return;
    destroy(parseInt(id))
      .then(() => setRenderProducts((prev) => !prev))
      .catch((err) => console.error(err));
  };
  // Sin sesión (demo) se muestra igual: el servidor pide iniciar sesión
  if (sesion && !permitido(sesion, "PRODUCTO_BORRAR")) return null;
  return (
    <>
      <Button className="btn-edit" onClick={() => destroyBD(id)} title="Eliminar Producto">
        <i className="fa-regular fa-trash-can"></i>
      </Button>
    </>
  );
}
