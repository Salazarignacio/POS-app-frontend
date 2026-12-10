import SearchIndex from "../reutilizable/SearchIndex";
import { useState, useEffect } from "react";
import { getByCode } from "../api/ProductoService";
import VentasPage from "../pages/VentasPage";
import "../style/Style-ventas.css";
import CajaBarra from "./CajaBarra";
import TicketComponent from "./TicketComponent";
import { useRef } from "react";
import { toast } from "react-hot-toast";
import { anotarQuitado, conMaximos, guardarCarrito, leerCarrito } from "../api/control";
import { esPesado, sumarPeso } from "../api/peso";
import PesoModal from "./PesoModal";
import FueraCatalogoModal from "./FueraCatalogoModal";
import useSesion from "../context/useSesion";
import { estadoPermiso } from "../api/http";
import { ACCION_FUERA_CATALOGO, buscarEscaneado, crearRenglon } from "../api/fueraCatalogo";

/**
 * Cada usuario tiene su propio carrito: al cambiar quien tiene la sesión, la pantalla de venta se arma
 * de nuevo con el carrito de ese usuario (así nadie ve ni cobra la venta a medio cargar de otro).
 */
export default function VentasComponent() {
  const usuario = useSesion()?.usuario ?? "";
  return <Venta key={usuario} usuario={usuario} />;
}

function Venta({ usuario }) {
  const [prodPosibles, setProdPosibles] = useState([]);
  const [productos, setCarrito] = useState(() => leerCarrito(usuario));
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
  // Producto por peso esperando que el cajero cargue cuánto pesa (y si es para cambiar el peso de uno del carrito)
  const [pesando, setPesando] = useState(null);
  // Artículo sin cargar que se está por agregar: { texto, cantidad } con lo que se buscó
  const [sinCargar, setSinCargar] = useState(null);
  const sesion = useSesion();
  const estadoFuera = estadoPermiso(sesion, ACCION_FUERA_CATALOGO);
  const puedeFuera = estadoFuera !== "NO";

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
        if (esPesado(prod) && !quantity) {
          setPesando({ producto: prod });
          return;
        }
        setProductos((prev) => {
          const existe = prev.find((p) => p.codigo === prod.codigo);
          if (existe) {
            return prev.map((p) =>
              p.codigo === prod.codigo
                ? { ...p, cantidad: esPesado(p) ? sumarPeso(p.cantidad, quantity) : p.cantidad + (quantity || 1) }
                : p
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
    guardarCarrito(usuario, productos);
  }, [usuario, productos]);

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

  // Agrega un producto pesado (o le suma peso si ya está: otra horma del mismo queso)
  const agregarPesado = (prod, kilos) => {
    setProductos((prev) => {
      const existe = prev.find((p) => p.codigo == prod.codigo);
      if (existe) {
        const actualizado = { ...existe, cantidad: sumarPeso(existe.cantidad, kilos) };
        return [actualizado, ...prev.filter((p) => p.codigo !== prod.codigo)];
      }
      return [{ ...prod, cantidad: kilos, originalPrecio: prod.precio }, ...prev];
    });
  };

  // Lo que se confirmó en el cartel de peso: agrega el producto o cambia el peso del que ya está en el carrito
  const confirmarPeso = (kilos) => {
    const { producto, editar } = pesando;
    if (editar) {
      setProductos((prev) => prev.map((p) => (p.codigo === producto.codigo ? { ...p, cantidad: kilos } : p)));
    } else {
      agregarPesado(producto, kilos);
    }
    setPesando(null);
    setTimeout(focusFirstInput, 0);
  };

  // cantidad: la que se escribió con "3*codigo" (null si no se escribió)
  const searchCode = async (code, cantidad = null) => {
    if (!code) return false;

    let data = await getByCode(code);

    if (data && data.length > 0) {
      data = data[0];
      if (esPesado(data)) {
        // Con "0,350*codigo" el peso ya viene escrito; si no, se pide
        if (cantidad) agregarPesado(data, cantidad);
        else setPesando({ producto: data });
        return true;
      }
      if (cantidad != null && !Number.isInteger(cantidad)) {
        toast.error(`${data.articulo} se vende por unidad: la cantidad tiene que ser entera`);
        return true;
      }
      cantidad = cantidad ?? 1;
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

  // Un código o nombre que no está en el catálogo: si el usuario puede venderlo igual, se abre el cartel.
  // Si es un código escaneado que ya se cargó a mano en esta venta, se le suma la cantidad.
  const noEncontrado = (texto, cantidad) => {
    if (!puedeFuera) return false;
    const yaEsta = buscarEscaneado(productosRef.current, texto);
    if (yaEsta) {
      const suma = Number.isInteger(cantidad) && cantidad > 0 ? cantidad : 1;
      setProductos((prev) => [
        { ...yaEsta, cantidad: yaEsta.cantidad + suma },
        ...prev.filter((p) => p.codigo !== yaEsta.codigo),
      ]);
      return true;
    }
    setSinCargar({ texto, cantidad });
    return true;
  };

  const confirmarSinCargar = (articulo, codigoEscaneado) => {
    setProductos((prev) => [crearRenglon(articulo, codigoEscaneado), ...prev]);
    setSinCargar(null);
    setTimeout(focusFirstInput, 0);
  };

  // + / - en el buscador vacío: cambia la cantidad del último producto agregado
  const ajustarUltimo = (delta) => {
    // A un producto pesado no se le suma "uno": se vuelve a pedir el peso
    const primero = productosRef.current[0];
    if (primero && esPesado(primero)) {
      setPesando({ producto: primero, editar: true });
      return;
    }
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
            onNoEncontrado={noEncontrado}
            onSinCargar={puedeFuera ? () => setSinCargar({ texto: "", cantidad: null }) : undefined}
          ></SearchIndex>
          {productos.length === 0 ? (
            <div className="carrito-vacio">
              <div className="carrito-vacio-icono" aria-hidden="true">
                <i className="fa-solid fa-barcode"></i>
              </div>
              <h4>Listo para vender</h4>
              <p>Escaneá un producto o escribí su nombre en el buscador.</p>
              <ul className="carrito-vacio-pasos">
                <li><kbd>Enter</kbd> agrega</li>
                <li><kbd>3*</kbd> + código agrega 3</li>
                <li><kbd>F9</kbd> cobra</li>
              </ul>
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
                  editarPeso={(producto) => setPesando({ producto, editar: true })}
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
      <FueraCatalogoModal
        pedido={sinCargar}
        conAutorizacion={estadoFuera === "AUTORIZACION"}
        onConfirmar={confirmarSinCargar}
        onCancelar={() => {
          setSinCargar(null);
          setTimeout(focusFirstInput, 0);
        }}
      />
      <PesoModal
        producto={pesando?.producto}
        onConfirmar={confirmarPeso}
        onCancelar={() => {
          setPesando(null);
          setTimeout(focusFirstInput, 0);
        }}
      />
    </>
  );
}
