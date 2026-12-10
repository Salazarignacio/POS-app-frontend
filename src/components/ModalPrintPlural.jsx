import { Button } from "react-bootstrap";
import { SelectedIds } from "../context/SelectedIds";      
import { useContext } from "react";

export default function ModalPrintPlural({ printMultiple }) {
  const { selectedProducts } = useContext(SelectedIds);
  const isEmpty = selectedProducts.length < 2; // Habilitar solo con 2 o más

  return (
    <>
      <Button
        variant=""
        className="btn-secundario"
        disabled={isEmpty}
        title={isEmpty ? "Tildá dos o más productos de la lista para usar esto" : undefined}
        onClick={printMultiple}
      >
        Imprimir etiquetas <i className="fa-solid fa-print" aria-hidden="true"></i>
      </Button>
    </>
  );
}
