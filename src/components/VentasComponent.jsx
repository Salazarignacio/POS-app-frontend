import SearchIndex from "../reutilizable/SearchIndex";
import { useState, useEffect } from "react";
import { getByCode } from "../api/ProductoService";
import VentasPage from "../pages/VentasPage";
import "../style/Style-ventas.css";
import CajaBarra from "./CajaBarra";
import TicketComponent from "./TicketComponent";
import { useRef } from "react";
import { toast } from "react-hot-toast";
import { anotarQuitado, conMaximos } from "../api/control";

export default function VentasComponent() {
  const [prodPosibles, setProdPosibles] = useState([]);
  const [productos, setCarrito] = useState(() => {
    const guardados = localStorage.getItem("productos");
    return guardados ? JSON.parse(guardados) : [];
  });
  // Cada cambio del carrito pasa por acá: cada producto recuerda la mayor cantidad que tuvo, así lo que
  // se baja antes de cobrar queda registrado como anulación (control contra cobros que después se anulan)
  const setProductos = (cambio) =>
    setCarrito((prev) => conMaximos(typeof cambio === "function" ? cambio(prev) : cambio));
  // Último carrito, para leerlo desde los eventos de la IA (registrados una sola vez)
  const productosRef = useRef(productos);
  useEffect(() => {
    productosRef.current = productos;
  }, [productos]);
  const firstInputRef = useRef(null);

  useEffect(() => {
    const handleAiCartUpdate = (e) => {
      const { filter, quantity } = e.detail;
      setProductos((prev) => {
        const item = prev.find(p => 
          (p.articulo && p.articulo.toLowerCase().includes(filter.toLowerCase())) ||
          (p.codigo && p.codigo.toLowerCase() === filter.toLowerCase())
        );

        if (item) {
          toast.success(`Cantidad de ${item.articulo} actualizada a ${quantity}`);
          return prev.map(p => p.codigo === item.codigo ? { ...p, cantidad: quantity } : p);
        } else {
          toast.error(`"${filter}" no está en el carrito`);
          return prev;
        }
      });
    };

    window.addEventListener('ai-update-cart', handleAiCartUpdate);
    
    const handleAiClearCart = () => {
      productosRef.current.forEach(anotarQuitado);
      setProductos([]);
      toast.success("Carrito vaciado");
    };
    window.addEventListener('ai-clear-cart', handleAiClearCart);

    const handleAiAddToCart = async (e) => {
      const { filter, quantity } = e.detail;
      const data = await getByCode(filter);
      if (data && data.length > 0) {
        const prod = data[0];
        setProductos((prev) => {
          const existe = prev.find((p) => p.codigo === prod.codigo);
          if (existe) {
            return prev.map((p) =>
              p.codigo === prod.codigo ? { ...p, cantidad: p.cantidad + (quantity || 1) } : p
            );
          }
          return [{ ...prod, cantidad: quantity || 1, originalPrecio: prod.precio }, ...prev];
        });
        toast.success(`Agregado: ${prod.articulo}`);
      } else {
        toast.error(`No encontré el producto "${filter}" para agregar`);
      }
    };
    window.addEventListener('ai-add-to-cart', handleAiAddToCart);

    const handleAiRemoveFromCart = (e) => {
      const { filter } = e.detail;
      const item = productosRef.current.find(p =>
        (p.articulo && p.articulo.toLowerCase().includes(filter.toLowerCase())) ||
        (p.codigo && p.codigo.toLowerCase() === filter.toLowerCase())
      );
      if (item) {
        anotarQuitado(item);
        setProductos((prev) => prev.filter(p => p.codigo !== item.codigo));
        toast.success(`Eliminado: ${item.articulo}`);
      } else {
        toast.error(`"${filter}" no está en el carrito`);
      }
    };
    window.addEventListener('ai-remove-from-cart', handleAiRemoveFromCart);

    const handleAiCheckout = () => {
      // Disparamos un evento para que TicketComponent lo capture si es necesario, 
      // o simplemente buscamos el botón de imprimir y le damos click si existe.
      const checkoutBtn = document.querySelector('.btn-print');
      if (checkoutBtn && !checkoutBtn.disabled) {
        checkoutBtn.click();
      } else {
        toast.error("No se puede finalizar la venta (carrito vacío o faltan datos)");
      }
    };
    window.addEventListener('ai-checkout', handleAiCheckout);

    return () => {
      window.removeEventListener('ai-update-cart', handleAiCartUpdate);
      window.removeEventListener('ai-clear-cart', handleAiClearCart);
      window.removeEventListener('ai-add-to-cart', handleAiAddToCart);
      window.removeEventListener('ai-remove-from-cart', handleAiRemoveFromCart);
      window.removeEventListener('ai-checkout', handleAiCheckout);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("productos", JSON.stringify(productos));
  }, [productos]);

  /* Focus */
  const focusFirstInput = () => {
    firstInputRef.current?.focus();
  };
  const searchPosible = async (code) => {
    if (!code) {
      setProdPosibles([]);
      return;
    }

    let data = await getByCode(code);
    if (data) {
      setProdPosibles(data);
    } else setProdPosibles([]);
  };

  const searchCode = async (code, cantidad = 1) => {
    if (!code) return false;

    let data = await getByCode(code);

    if (data && data.length > 0) {
      data = data[0];
      setProductos((prev) => {
        const existe = prev.find((p) => p.codigo == data.codigo);

        if (existe) {
          // Al repetir un producto, se sube su cantidad y pasa arriba de la lista,
          // así + y - del buscador siempre actúan sobre el último que se tocó
          const actualizado = { ...existe, cantidad: existe.cantidad + cantidad };
          return [actualizado, ...prev.filter((p) => p.codigo !== data.codigo)];
        }

        return [{ ...data, cantidad, originalPrecio: data.precio }, ...prev];
      });
      return true;
    }
    return false;
  };

  // + / - en el buscador vacío: cambia la cantidad del último producto agregado
  const ajustarUltimo = (delta) => {
    setProductos((prev) => {
      if (prev.length === 0) return prev;
      const [ultimo, ...resto] = prev;
      return [{ ...ultimo, cantidad: Math.max(1, ultimo.cantidad + delta) }, ...resto];
    });
  };

  const eliminarProducto = (codigo) => {
    const item = productos.find((p) => p.codigo === codigo);
    if (item) anotarQuitado(item);
    setProductos((prev) => prev.filter((p) => p.codigo !== codigo));
  };

  const actualizarCantidad = (codigo, nuevaCantidad) => {
    setProductos((prev) =>
      prev.map((p) =>
        p.codigo === codigo ? { ...p, cantidad: nuevaCantidad } : p,
      ),
    );
  };

  const actualizarPrecio = (codigo, nuevoPrecio) => {
    setProductos((prev) =>
      prev.map((p) =>
        p.codigo === codigo ? { ...p, precio: nuevoPrecio } : p,
      ),
    );
  };

  return (
    <>
      {/* <h2>Ventas</h2> */}
      <div className="ventas-container">
        <div className="productos-ventas">
          <SearchIndex
            searchCode={searchCode}
            searchPosible={searchPosible}
            posibles={prodPosibles}
            inputRef={firstInputRef}
            onAjustarUltimo={ajustarUltimo}
            onFiar={() => window.dispatchEvent(new Event("abrir-fiar"))}
            puedeFiar={productos.length > 0}
          ></SearchIndex>
          {productos.length === 0 ? (
            <div className="no-products d-flex flex-column align-items-center justify-content-center py-5 h-100">
               <i className="fa-solid fa-cart-plus fa-3x mb-3 opacity-20"></i>
               <p className="fs-5 fw-bold opacity-50">Tu carrito está vacío</p>
               <p className="small opacity-40">Busca productos para comenzar la venta</p>
            </div>
          ) : (
            <>
              <div className="carrito-titulos">
                {/* <span>Codigo</span> */}
                <span>Nombre</span>
                <span>P. Unitario</span>
                <span>Cantidad</span>
                <span>Subtotal</span>
                <span></span>
              </div>
              <div className="scroll">
                <VentasPage
                  props={productos}
                  eliminarProducto={eliminarProducto}
                  actualizarCantidad={actualizarCantidad}
                  actualizarPrecio={actualizarPrecio}
                  focusFirstInput={focusFirstInput}
                ></VentasPage>
              </div>
            </>
          )}
        </div>
        <div className="ticket-ventas">
          <CajaBarra />
          <TicketComponent prods={productos} setProductos={setProductos} />
        </div>
      </div>
    </>
  );
}
