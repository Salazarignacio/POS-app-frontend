import { useContext, useEffect, useMemo, useState } from "react";
import { Spinner } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { SmartImportContext } from "../context/smartImport";
import { getAll, update } from "../api/ProductoService";
import { getAllProv } from "../api/ProveedorService";
import { cruzarListaConCatalogo, calcularPrecioNuevo, parsearPrecio } from "../api/PreciosIA";
import ModoIA from "./ModoIA";
import "../style/ActualizarPrecios.css";

const INSTRUCCION = `Analiza esta lista de precios de un proveedor y extrae cada producto con su precio.
Devuelve ÚNICAMENTE un JSON con este formato: {"productos":[{"codigo": "...", "articulo": "...", "precio": 0}]}

REGLAS:
1. "articulo": el nombre completo tal como figura, con marca, variedad y tamaño o presentación (ej: "Bonaqua con gas 1,5 L").
2. "codigo": el código de barras o código del producto si figura; si no, null.
3. "precio": el precio por unidad como número. Si hay varias columnas de precio, usá el precio final por unidad.
4. Ignorá títulos, encabezados, totales y filas sin precio.`;

const REDONDEOS = [
  { valor: 0, texto: "Sin redondeo" },
  { valor: 10, texto: "A $10" },
  { valor: 50, texto: "A $50" },
  { valor: 100, texto: "A $100" },
];

const ALERTA_CAMBIO_PCT = 50;

const pesos = (n) =>
  n == null ? "-" : `$${Number(n).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

export default function ActualizarPrecios({ modo, setModo }) {
  const { extractProductsFromFile } = useContext(SmartImportContext);

  const [archivo, setArchivo] = useState(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [proveedores, setProveedores] = useState([]);
  const [proveedorId, setProveedorId] = useState("todos");
  const [tipoPrecio, setTipoPrecio] = useState("venta");
  const [margen, setMargen] = useState(30);
  const [redondeo, setRedondeo] = useState(0);

  const [fase, setFase] = useState("inicio"); // inicio | procesando | revision | aplicando | listo
  const [progreso, setProgreso] = useState("");
  const [filas, setFilas] = useState([]);
  const [sinEncontrar, setSinEncontrar] = useState([]);
  const [verSinEncontrar, setVerSinEncontrar] = useState(false);
  const [aplicados, setAplicados] = useState([]); // [{ producto (antes), precioNuevo }]

  useEffect(() => {
    getAllProv()
      .then((data) => setProveedores(Array.isArray(data) ? data : []))
      .catch(() => setProveedores([]));
  }, []);

  const margenEfectivo = tipoPrecio === "costo" ? Number(margen) || 0 : 0;

  const precioNuevoDe = (fila) =>
    fila.precioManual != null
      ? fila.precioManual
      : calcularPrecioNuevo(fila.item.precioLista, margenEfectivo, redondeo);

  const cambioPct = (fila) => {
    const actual = fila.producto.precio;
    if (!actual) return null;
    return ((precioNuevoDe(fila) - actual) / actual) * 100;
  };

  const resumen = useMemo(() => {
    let suben = 0, bajan = 0, iguales = 0;
    for (const f of filas) {
      const c = cambioPct(f);
      if (c == null || Math.abs(c) < 0.01) iguales++;
      else if (c > 0) suben++;
      else bajan++;
    }
    return { suben, bajan, iguales, seleccionados: filas.filter((f) => f.seleccionado).length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filas, margenEfectivo, redondeo]);

  const elegirArchivo = (f) => {
    if (!f) return;
    const ok =
      f.type.startsWith("image/") ||
      [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ].includes(f.type);
    if (!ok) {
      toast.error("Formato no soportado. Usá JPG, PNG, PDF, DOCX o XLSX.");
      return;
    }
    setArchivo(f);
  };

  const comparar = async () => {
    if (!archivo) return;
    setFase("procesando");
    setAplicados([]);
    try {
      setProgreso("Leyendo la lista del proveedor...");
      const lista = await extractProductsFromFile(archivo, INSTRUCCION);
      const conPrecio = lista.filter((it) => parsearPrecio(it.precio));
      if (conPrecio.length === 0) throw new Error("No encontré productos con precio en el archivo.");

      setProgreso("Cargando tus productos...");
      let catalogo = await getAll({ completo: true });
      if (proveedorId !== "todos") {
        catalogo = catalogo.filter((p) => String(p.proveedorId) === String(proveedorId));
        if (catalogo.length === 0) throw new Error("Ese proveedor no tiene productos asignados. Elegí 'Todos mis productos'.");
      }

      setProgreso(`Buscando coincidencias para ${conPrecio.length} productos...`);
      const { coincidencias, sinEncontrar: faltan } = await cruzarListaConCatalogo(conPrecio, catalogo, setProgreso);

      const nuevas = coincidencias.map((c) => {
        const fila = { ...c, key: `${c.producto.id}-${c.item.indice}`, precioManual: null, seleccionado: false };
        const actual = c.producto.precio;
        const nuevo = calcularPrecioNuevo(c.item.precioLista, margenEfectivo, redondeo);
        const cambio = actual ? ((nuevo - actual) / actual) * 100 : null;
        // Se preseleccionan solo los cambios reales, confiables y sin saltos raros
        fila.seleccionado =
          c.confianza !== "baja" && cambio != null && Math.abs(cambio) >= 0.01 && Math.abs(cambio) <= ALERTA_CAMBIO_PCT;
        return fila;
      });
      setFilas(nuevas);
      setSinEncontrar(faltan);
      setVerSinEncontrar(false);
      setFase("revision");
      toast.success(`Encontré ${nuevas.length} de ${conPrecio.length} productos de la lista`);
    } catch (err) {
      console.error(err);
      toast.error(err.message || "No se pudo procesar la lista");
      setFase("inicio");
    } finally {
      setProgreso("");
    }
  };

  const cambiarFila = (key, cambios) =>
    setFilas((prev) => prev.map((f) => (f.key === key ? { ...f, ...cambios } : f)));

  const todosSeleccionados = filas.length > 0 && filas.every((f) => f.seleccionado);
  const seleccionarTodos = (valor) => setFilas((prev) => prev.map((f) => ({ ...f, seleccionado: valor })));

  const aplicar = async () => {
    const elegidas = filas.filter((f) => f.seleccionado);
    if (elegidas.length === 0) return;
    setFase("aplicando");
    const hechos = [];
    let fallos = 0;
    for (let i = 0; i < elegidas.length; i++) {
      const f = elegidas[i];
      setProgreso(`Actualizando precios (${i + 1} de ${elegidas.length})...`);
      const precioNuevo = precioNuevoDe(f);
      try {
        // Se manda el producto completo para no perder stock, categoría ni proveedor
        const res = await update(f.producto.id, { ...f.producto, precio: precioNuevo, porcentaje: null });
        if (res.ok) hechos.push({ producto: f.producto, precioNuevo });
        else fallos++;
      } catch {
        fallos++;
      }
    }
    setAplicados(hechos);
    setProgreso("");
    setFase("listo");
    if (fallos) toast.error(`Se actualizaron ${hechos.length} precios y fallaron ${fallos}.`);
    else toast.success(`Se actualizaron ${hechos.length} precios`);
  };

  const deshacer = async () => {
    setFase("aplicando");
    let fallos = 0;
    for (let i = 0; i < aplicados.length; i++) {
      setProgreso(`Restaurando precios (${i + 1} de ${aplicados.length})...`);
      try {
        const res = await update(aplicados[i].producto.id, { ...aplicados[i].producto, porcentaje: null });
        if (!res.ok) fallos++;
      } catch {
        fallos++;
      }
    }
    setProgreso("");
    setAplicados([]);
    setFase("revision");
    if (fallos) toast.error(`No se pudieron restaurar ${fallos} precios.`);
    else toast.success("Precios restaurados");
  };

  const empezarDeNuevo = () => {
    setFilas([]);
    setSinEncontrar([]);
    setAplicados([]);
    setArchivo(null);
    setFase("inicio");
  };

  const ocupado = fase === "procesando" || fase === "aplicando";

  return (
    <div className="ia-carga-container">
      {/* PANEL IZQUIERDO: archivo y opciones */}
      <div className="ia-carga-panel">
        <ModoIA modo={modo} setModo={setModo} />

        <div
          className={`ia-carga-upload ap-upload ${arrastrando ? "is-dragging" : ""}`}
          onClick={() => !ocupado && document.getElementById("ap-archivo").click()}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastrando(false);
            elegirArchivo(e.dataTransfer.files?.[0]);
          }}
        >
          <input
            id="ap-archivo"
            type="file"
            accept="image/*,.pdf,.docx,.xlsx"
            style={{ display: "none" }}
            onChange={(e) => {
              elegirArchivo(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <i className={`fa-solid ${archivo ? "fa-file-circle-check" : "fa-file-invoice-dollar"} fa-2x opacity-50`}></i>
          <div>
            <h5 className="mb-1">{archivo ? archivo.name : "Subí la lista de precios del proveedor"}</h5>
            <p className="small opacity-50 mb-0">Foto, PDF, Word o Excel</p>
          </div>
        </div>

        <div className="ap-opciones">
          <label className="ap-campo">
            <span>Comparar con</span>
            <select value={proveedorId} onChange={(e) => setProveedorId(e.target.value)} disabled={ocupado}>
              <option value="todos">Todos mis productos</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>
                  Productos de {p.nombre}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="ap-campo" disabled={ocupado}>
            <legend>Los precios de la lista son</legend>
            <div className="ap-segmentado">
              <label className={tipoPrecio === "venta" ? "activo" : ""}>
                <input type="radio" name="tipoPrecio" value="venta" checked={tipoPrecio === "venta"} onChange={() => setTipoPrecio("venta")} />
                Precio de venta
              </label>
              <label className={tipoPrecio === "costo" ? "activo" : ""}>
                <input type="radio" name="tipoPrecio" value="costo" checked={tipoPrecio === "costo"} onChange={() => setTipoPrecio("costo")} />
                Mi costo
              </label>
            </div>
          </fieldset>

          <div className="ap-fila-campos">
            {tipoPrecio === "costo" && (
              <label className="ap-campo">
                <span>Margen</span>
                <div className="ap-input-sufijo">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={margen}
                    onChange={(e) => setMargen(e.target.value)}
                    disabled={ocupado}
                  />
                  <span>%</span>
                </div>
              </label>
            )}
            <label className="ap-campo">
              <span>Redondear</span>
              <select value={redondeo} onChange={(e) => setRedondeo(Number(e.target.value))} disabled={ocupado}>
                {REDONDEOS.map((r) => (
                  <option key={r.valor} value={r.valor}>
                    {r.texto}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <button
          className={ocupado || !archivo ? "btn-vacio py-3" : "btn-mas py-3"}
          onClick={comparar}
          disabled={ocupado || !archivo}
          style={{ width: "100%", marginLeft: 0, height: "56px", fontSize: "1.05rem", borderRadius: "15px" }}
        >
          {fase === "procesando" ? (
            <>
              <Spinner animation="border" size="sm" className="me-2" />
              Comparando...
            </>
          ) : (
            <>
              <i className="fa-solid fa-scale-balanced me-2"></i>
              Comparar con mis productos
            </>
          )}
        </button>
      </div>

      {/* PANEL DERECHO: revisión */}
      <div className="ia-carga-results ap-resultados">
        {ocupado ? (
          <div className="ap-vacio">
            <Spinner animation="border" className="custom-spinner" style={{ width: "3.5rem", height: "3.5rem" }} />
            <h4 className="mt-4 mb-1">{fase === "aplicando" ? "Guardando cambios" : "Analizando la lista"}</h4>
            <p className="small opacity-75 mb-0">{progreso}</p>
          </div>
        ) : fase === "inicio" ? (
          <div className="ap-vacio opacity-75">
            <i className="fa-solid fa-tags fa-3x mb-3 opacity-50"></i>
            <h4 className="fw-bold">Actualizá precios desde la lista del proveedor</h4>
            <p className="small mb-0 ap-texto-ancho">
              La IA busca cada producto de la lista entre los tuyos, aunque estén escritos distinto, y te muestra el precio actual
              al lado del nuevo. Solo se cambia el precio: el stock, la categoría y el proveedor quedan como están.
            </p>
          </div>
        ) : fase === "listo" ? (
          <div className="ap-vacio">
            <i className="fa-solid fa-circle-check fa-3x mb-3 ap-ok"></i>
            <h4 className="fw-bold">Se actualizaron {aplicados.length} precios</h4>
            <p className="small opacity-75">Si algo no quedó bien, podés volver a los precios anteriores.</p>
            <div className="d-flex gap-2 flex-wrap justify-content-center">
              {aplicados.length > 0 && (
                <button type="button" className="ap-btn-secundario" onClick={deshacer}>
                  <i className="fa-solid fa-rotate-left me-2"></i>Deshacer cambios
                </button>
              )}
              <button type="button" className="ap-btn-secundario" onClick={empezarDeNuevo}>
                Subir otra lista
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="ap-cabecera">
              <h4 className="ticket-title mb-0">Revisá los cambios</h4>
              <div className="ap-chips">
                <span className="ap-chip">{filas.length} encontrados</span>
                <span className="ap-chip sube">▲ {resumen.suben} suben</span>
                <span className="ap-chip baja">▼ {resumen.bajan} bajan</span>
                {resumen.iguales > 0 && <span className="ap-chip">{resumen.iguales} sin cambio</span>}
                {sinEncontrar.length > 0 && (
                  <button type="button" className="ap-chip ap-chip-boton" onClick={() => setVerSinEncontrar((v) => !v)}>
                    {sinEncontrar.length} no encontrados {verSinEncontrar ? "▴" : "▾"}
                  </button>
                )}
              </div>
            </div>

            {verSinEncontrar && (
              <div className="ap-sin-encontrar">
                <p className="small mb-2 opacity-75">
                  Estos productos de la lista no coinciden con ninguno tuyo. Si son nuevos, podés cargarlos desde "Cargar productos".
                </p>
                <ul>
                  {sinEncontrar.map((it) => (
                    <li key={it.indice}>
                      <span>{it.articulo}</span>
                      <span className="num">{pesos(it.precioLista)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="scroll ap-tabla-scroll">
              <table className="ap-tabla">
                <thead>
                  <tr>
                    <th className="ap-col-check">
                      <input
                        type="checkbox"
                        aria-label="Seleccionar todos"
                        checked={todosSeleccionados}
                        onChange={(e) => seleccionarTodos(e.target.checked)}
                      />
                    </th>
                    <th>Producto</th>
                    <th className="num">Actual</th>
                    <th className="num">Nuevo</th>
                    <th className="num">Cambio</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((f) => {
                    const nuevo = precioNuevoDe(f);
                    const c = cambioPct(f);
                    const sinCambio = c == null || Math.abs(c) < 0.01;
                    const alerta = f.confianza === "baja" || (c != null && Math.abs(c) > ALERTA_CAMBIO_PCT);
                    return (
                      <tr key={f.key} className={`${f.seleccionado ? "" : "ap-off"} ${alerta ? "ap-alerta" : ""}`}>
                        <td className="ap-col-check">
                          <input
                            type="checkbox"
                            aria-label={`Actualizar ${f.producto.articulo}`}
                            checked={f.seleccionado}
                            onChange={(e) => cambiarFila(f.key, { seleccionado: e.target.checked })}
                          />
                        </td>
                        <td>
                          <div className="ap-nombre">{f.producto.articulo}</div>
                          <div className="ap-lista">
                            <span className={`ap-origen ${f.origen}`}>
                              {f.origen === "codigo" ? "Código" : f.origen === "nombre" ? "Nombre" : `IA · ${f.confianza}`}
                            </span>
                            <span title="Como figura en la lista">“{f.item.articulo}” · {pesos(f.item.precioLista)}</span>
                          </div>
                          {alerta && (
                            <div className="ap-aviso">
                              <i className="fa-solid fa-triangle-exclamation me-1"></i>
                              {f.confianza === "baja" ? "Coincidencia dudosa: revisá que sea el mismo producto" : "Cambio grande: revisá el precio"}
                            </div>
                          )}
                        </td>
                        <td className="num">{pesos(f.producto.precio)}</td>
                        <td className="num">
                          <input
                            className="ap-precio-input"
                            type="number"
                            min="0"
                            step="any"
                            aria-label={`Precio nuevo de ${f.producto.articulo}`}
                            value={nuevo}
                            onChange={(e) =>
                              cambiarFila(f.key, {
                                precioManual: e.target.value === "" ? null : Number(e.target.value),
                                seleccionado: true,
                              })
                            }
                          />
                        </td>
                        <td className={`num ap-cambio ${sinCambio ? "" : c > 0 ? "sube" : "baja"}`}>
                          {sinCambio ? "=" : `${c > 0 ? "▲" : "▼"} ${Math.abs(c).toFixed(1)}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="ap-pie">
              <button type="button" className="ap-btn-secundario" onClick={empezarDeNuevo}>
                Cancelar
              </button>
              <button
                type="button"
                className={resumen.seleccionados ? "btn-mas" : "btn-vacio"}
                style={{ marginLeft: 0 }}
                disabled={!resumen.seleccionados}
                onClick={aplicar}
              >
                <i className="fa-solid fa-check me-2"></i>
                Actualizar {resumen.seleccionados} {resumen.seleccionados === 1 ? "precio" : "precios"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
