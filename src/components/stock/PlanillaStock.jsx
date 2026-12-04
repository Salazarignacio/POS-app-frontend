import { useEffect, useMemo, useRef, useState } from "react";
import { plural } from "../../api/stock";
import { agregarCategoria, buscarProductos, paraEnviar, soloCantidad, sumarUno } from "../../api/stock";

/**
 * Planilla para cargar productos con una cantidad: se usa para las entradas de mercadería y los conteos.
 * - Con el lector de códigos (o escribiendo el código y Enter) cada pasada suma una unidad.
 * - Escribiendo un nombre aparecen sugerencias.
 * - En un conteo se puede agregar una categoría entera para contarla producto por producto.
 * - Lo cargado se guarda en el navegador hasta confirmar, así no se pierde si se recarga la página.
 *
 * En un conteo NO se muestra el stock del sistema: quien cuenta no debe saber cuánto "debería" haber.
 */
export default function PlanillaStock({
  productos,
  clave,
  conteo = false,
  textoNota,
  textoConfirmar,
  onConfirmar,
}) {
  const [planilla, setPlanilla] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(clave))?.planilla || [];
    } catch {
      return [];
    }
  });
  const [nota, setNota] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(clave))?.nota || "";
    } catch {
      return "";
    }
  });
  const [busqueda, setBusqueda] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [categoria, setCategoria] = useState("");
  const buscadorRef = useRef(null);

  useEffect(() => {
    if (planilla.length || nota) localStorage.setItem(clave, JSON.stringify({ planilla, nota }));
    else localStorage.removeItem(clave);
  }, [clave, planilla, nota]);

  const categorias = useMemo(
    () => [...new Set(productos.map((p) => p.categoria || "").filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [productos],
  );
  const sugerencias = useMemo(() => buscarProductos(productos, busqueda), [productos, busqueda]);
  const resumen = paraEnviar(planilla);

  const agregar = (producto) => {
    setPlanilla((prev) => sumarUno(prev, producto));
    setBusqueda("");
    buscadorRef.current?.focus();
  };

  const alBuscar = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    // Un código exacto (lector) o una sola coincidencia se agregan directo
    if (sugerencias.length === 1) agregar(sugerencias[0]);
  };

  const cambiarCantidad = (productoId, valor) =>
    setPlanilla((prev) => prev.map((r) => (r.productoId === productoId ? { ...r, cantidad: soloCantidad(valor) } : r)));

  const quitar = (productoId) => setPlanilla((prev) => prev.filter((r) => r.productoId !== productoId));

  const sumarCategoria = () => {
    if (!categoria) return;
    setPlanilla((prev) => agregarCategoria(prev, productos, categoria));
    if (!nota) setNota(categoria);
    setCategoria("");
  };

  const vaciar = () => {
    setPlanilla([]);
    setNota("");
    buscadorRef.current?.focus();
  };

  const confirmar = async () => {
    if (!resumen.items.length || enviando) return;
    setEnviando(true);
    try {
      const ok = await onConfirmar(nota.trim(), resumen.items, resumen);
      if (ok) vaciar();
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="stock-planilla">
      <div className="stock-herramientas">
        <div className="stock-buscador">
          <input
            ref={buscadorRef}
            className="form-control"
            autoFocus
            placeholder="Pasá el lector o escribí código o nombre"
            aria-label="Buscar producto"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={alBuscar}
          />
          {sugerencias.length > 0 && (
            <ul className="stock-sugerencias" role="listbox">
              {sugerencias.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => agregar(p)}>
                    <span>{p.articulo}</span>
                    <small>{p.codigo}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {conteo && categorias.length > 0 && (
          <div className="stock-categoria">
            <select
              className="form-select"
              aria-label="Categoría para contar"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
            >
              <option value="">Contar una categoría...</option>
              {categorias.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-outline-secondary" onClick={sumarCategoria} disabled={!categoria}>
              Agregar
            </button>
          </div>
        )}
      </div>

      {planilla.length === 0 ? (
        <p className="stock-vacio">
          {conteo
            ? "Pasá cada producto por el lector (cada pasada suma 1) o agregá una categoría y escribí cuánto hay de cada uno."
            : "Pasá cada producto que llegó por el lector (cada pasada suma 1) o escribí la cantidad."}
        </p>
      ) : (
        <table className="stock-tabla">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="num">{conteo ? "Contado" : "Llegaron"}</th>
              <th aria-label="Quitar"></th>
            </tr>
          </thead>
          <tbody>
            {planilla.map((r) => (
              <tr key={r.productoId} className={r.cantidad === "" ? "sin-cargar" : ""}>
                <td>
                  {r.articulo}
                  <small>
                    {r.codigo}
                    {r.categoria && ` · ${r.categoria}`}
                  </small>
                </td>
                <td className="num">
                  <input
                    className="stock-cantidad"
                    inputMode="decimal"
                    aria-label={`Cantidad de ${r.articulo}`}
                    value={r.cantidad}
                    placeholder="—"
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => cambiarCantidad(r.productoId, e.target.value)}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="stock-quitar"
                    onClick={() => quitar(r.productoId)}
                    aria-label={`Quitar ${r.articulo}`}
                    title="Quitar"
                  >
                    <i className="fa-solid fa-xmark"></i>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="stock-pie">
        <input
          className="form-control"
          placeholder={textoNota}
          aria-label="Nota"
          maxLength={200}
          value={nota}
          onChange={(e) => setNota(e.target.value)}
        />
        <span className="stock-resumen">
          {plural(resumen.items.length, "producto", "productos")} · {plural(resumen.unidades, "unidad", "unidades")}
          {resumen.sinCargar > 0 && <em> · {resumen.sinCargar} sin cargar (no se tocan)</em>}
        </span>
        {planilla.length > 0 && (
          <button type="button" className="btn btn-outline-secondary" onClick={vaciar} disabled={enviando}>
            Vaciar
          </button>
        )}
        <button
          type="button"
          className="btn caja-btn-principal"
          onClick={confirmar}
          disabled={!resumen.items.length || enviando}
        >
          {enviando ? "Guardando..." : textoConfirmar}
        </button>
      </div>
    </div>
  );
}
