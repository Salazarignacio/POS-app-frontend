import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { getAll } from "../api/ProductoService";
import { registrarConteo, registrarEntrada } from "../api/StockService";
import { plural } from "../api/stock";
import { permitido } from "../api/http";
import useSesion from "../context/useSesion";
import MovimientosStock from "./stock/MovimientosStock";
import PlanillaStock from "./stock/PlanillaStock";
import ResultadoConteo from "./stock/ResultadoConteo";
import "../style/Historial.css";
import "../style/Caja.css";
import "../style/Stock.css";

const VISTAS = [
  { id: "conteo", texto: "Conteo", permiso: "STOCK_CONTEO" },
  { id: "entrada", texto: "Entrada de mercadería", permiso: "STOCK_ENTRADA" },
  { id: "movimientos", texto: "Movimientos", permiso: "STOCK_VER" },
];

/**
 * Control de stock (cada parte según los permisos del rol):
 * - Conteo: se cuenta la mercadería y el sistema muestra lo que falta, en unidades y en pesos.
 * - Entrada: lo que llega de los proveedores suma al stock.
 * - Movimientos: cada cambio de stock y precio, con quién y cuándo.
 */
export default function ControlStock() {
  const sesion = useSesion();
  // Sin sesión (demo de solo lectura) se ven todas: al confirmar, el servidor pide iniciar sesión
  const vistas = sesion ? VISTAS.filter((v) => permitido(sesion, v.permiso)) : VISTAS;
  const [elegida, setVista] = useState(null);
  // La elegida, si todavía la puede ver; si no, la primera que pueda
  const vista = vistas.some((v) => v.id === elegida) ? elegida : vistas[0]?.id;
  const [productos, setProductos] = useState([]);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vigente = true;
    getAll({ completo: true })
      .then((lista) => vigente && setProductos(lista))
      .catch((e) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, []);

  const recargarProductos = () => getAll({ completo: true }).then(setProductos).catch(() => {});

  const confirmarConteo = async (nota, items, resumen) => {
    const aviso = resumen.sinCargar > 0 ? `\n\n${plural(resumen.sinCargar, "producto", "productos")} sin cantidad no se van a tocar.` : "";
    if (!window.confirm(`¿Confirmar el conteo de ${plural(items.length, "producto", "productos")}? El stock pasa a ser lo contado.${aviso}`)) {
      return false;
    }
    try {
      setResultado(await registrarConteo(nota, items));
      recargarProductos();
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    }
  };

  const confirmarEntrada = async (nota, items, resumen) => {
    try {
      await registrarEntrada(nota, items);
      toast.success(`Entrada registrada: ${plural(items.length, "producto", "productos")}, ${plural(resumen.unidades, "unidad", "unidades")}`);
      recargarProductos();
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    }
  };

  return (
    <div className="historial stock">
      <header className="historial-cabecera">
        <div className="historial-vistas">
          <h2 className="historial-titulo">Control de stock</h2>
          <div className="historial-rangos" role="tablist" aria-label="Ver">
            {vistas.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={vista === v.id}
                className={vista === v.id ? "activo" : ""}
                onClick={() => {
                  setVista(v.id);
                  setResultado(null);
                }}
              >
                {v.texto}
              </button>
            ))}
          </div>
        </div>
      </header>

      {error && <p className="caja-error">{error}</p>}

      {vista === "conteo" &&
        (resultado ? (
          <div className="stock-vista">
            <h3 className="stock-subtitulo">Resultado del conteo{resultado.nota && `: ${resultado.nota}`}</h3>
            <ResultadoConteo conteo={resultado} />
            <button type="button" className="btn caja-btn-principal align-self-start" onClick={() => setResultado(null)}>
              Hacer otro conteo
            </button>
          </div>
        ) : (
          <>
            <p className="caja-ayuda">
              Contá lo que hay en el estante sin mirar el sistema. Al confirmar, el stock pasa a ser lo contado y se
              ve lo que falta.
            </p>
            <PlanillaStock
              productos={productos}
              clave="stock-borrador-conteo"
              conteo
              textoNota="Qué se contó (ej: cigarrillos, heladera)"
              textoConfirmar="Confirmar conteo"
              onConfirmar={confirmarConteo}
            />
          </>
        ))}

      {vista === "entrada" && (
        <>
          <p className="caja-ayuda">Cargá la mercadería que llegó: se suma al stock y queda registrada.</p>
          <PlanillaStock
            productos={productos}
            clave="stock-borrador-entrada"
            textoNota="Proveedor o remito (ej: Coca, remito 1234)"
            textoConfirmar="Registrar entrada"
            onConfirmar={confirmarEntrada}
          />
        </>
      )}

      {vista === "movimientos" && <MovimientosStock />}
    </div>
  );
}
