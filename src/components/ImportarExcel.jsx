import { useEffect, useMemo, useState } from "react";
import { Spinner } from "react-bootstrap";
import { toast } from "react-hot-toast";
import * as XLSX from "xlsx";
import { getAll, importarProductos } from "../api/ProductoService";
import { getAllProv } from "../api/ProveedorService";
import {
  CAMPOS,
  MAX_POR_IMPORTACION,
  armarProductos,
  clasificar,
  detectarColumnas,
  leerHoja,
  letraColumna,
  paraEnviar,
} from "../api/importarExcel";
import ModoIA from "./ModoIA";
import "../style/ActualizarPrecios.css";

// Lista de un proveedor en Excel con las columnas armadas: la lee la app, sin IA.

const REDONDEOS = [
  { valor: 0, texto: "Sin redondeo" },
  { valor: 10, texto: "A $10" },
  { valor: 50, texto: "A $50" },
  { valor: 100, texto: "A $100" },
];

const PESTANAS = [
  { id: "nuevo", texto: "nuevos" },
  { id: "cambia", texto: "cambian de precio" },
  { id: "igual", texto: "sin cambios" },
  { id: "problema", texto: "con problemas" },
];

// Con miles de filas, la tabla muestra las primeras (los totales y lo que se guarda incluyen todas)
const FILAS_VISIBLES = 300;
const EXTENSIONES = ".xlsx,.xls,.csv,.ods";

const pesos = (n) =>
  n == null ? "-" : `$${Number(n).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

export default function ImportarExcel({ modo, setModo }) {
  const [archivo, setArchivo] = useState(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [hoja, setHoja] = useState(null);
  const [filaTitulos, setFilaTitulos] = useState(-1);
  const [columnas, setColumnas] = useState(null);
  const [catalogo, setCatalogo] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [proveedorId, setProveedorId] = useState("");
  const [usarSugerido, setUsarSugerido] = useState(true);
  const [margen, setMargen] = useState(40);
  const [redondeo, setRedondeo] = useState(0);
  const [pestana, setPestana] = useState("nuevo");
  const [excluidas, setExcluidas] = useState(() => new Set());
  const [fase, setFase] = useState("inicio"); // inicio | leyendo | revision | guardando | listo
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    getAllProv()
      .then((data) => setProveedores(Array.isArray(data) ? data : []))
      .catch(() => setProveedores([]));
  }, []);

  const elegirArchivo = async (f) => {
    if (!f) return;
    if (!/\.(xlsx|xls|csv|ods)$/i.test(f.name)) {
      toast.error("Subí un Excel (.xlsx o .xls) o un .csv");
      return;
    }
    setArchivo(f);
    setFase("leyendo");
    try {
      const libro = XLSX.read(await f.arrayBuffer());
      const leida = leerHoja(libro);
      if (!leida.valores.length) throw new Error("El archivo no tiene datos");
      const deteccion = detectarColumnas(leida.textos);
      // El catálogo completo, para saber cuáles ya están cargados
      const productos = await getAll({ completo: true });
      setCatalogo(Array.isArray(productos) ? productos : []);
      setHoja(leida);
      setFilaTitulos(deteccion.filaTitulos);
      setColumnas(deteccion.columnas);
      setExcluidas(new Set());
      setPestana("nuevo");
      setFase("revision");
      if (deteccion.filaTitulos < 0) {
        toast("No reconocí los títulos de las columnas: elegilas a la izquierda.", { icon: "ℹ️" });
      }
    } catch (e) {
      console.error(e);
      toast.error(e.message === "El archivo no tiene datos" ? e.message : "No se pudo leer el archivo");
      setArchivo(null);
      setHoja(null);
      setFase("inicio");
    }
  };

  const listos = hoja && columnas && columnas.codigo != null && columnas.articulo != null
    && (columnas.costo != null || columnas.sugerido != null);

  const filas = useMemo(() => {
    if (!listos) return [];
    const productos = armarProductos(hoja, { filaTitulos, columnas }, { usarSugerido, margen: Number(margen) || 0, redondeo });
    return clasificar(productos, catalogo);
  }, [listos, hoja, filaTitulos, columnas, usarSugerido, margen, redondeo, catalogo]);

  const conteo = useMemo(() => {
    const c = { nuevo: 0, cambia: 0, igual: 0, problema: 0 };
    for (const f of filas) c[f.estado]++;
    return c;
  }, [filas]);

  const aEnviar = useMemo(() => paraEnviar(filas, excluidas), [filas, excluidas]);
  const visibles = useMemo(() => filas.filter((f) => f.estado === pestana), [filas, pestana]);
  const seleccionables = pestana === "nuevo" || pestana === "cambia";
  const todosTildados = seleccionables && visibles.length > 0 && visibles.every((f) => !excluidas.has(f.fila));

  const tildar = (fila, si) =>
    setExcluidas((prev) => {
      const n = new Set(prev);
      if (si) n.delete(fila);
      else n.add(fila);
      return n;
    });

  const tildarTodos = (si) =>
    setExcluidas((prev) => {
      const n = new Set(prev);
      for (const f of visibles) {
        if (si) n.delete(f.fila);
        else n.add(f.fila);
      }
      return n;
    });

  const cambiarColumna = (campo, valor) => {
    const col = valor === "" ? null : Number(valor);
    setColumnas((prev) => {
      const n = { ...prev };
      // Una columna es de un solo campo
      for (const k of Object.keys(n)) if (col != null && n[k] === col) n[k] = null;
      n[campo] = col;
      return n;
    });
  };

  const guardar = async () => {
    if (!aEnviar.length) return;
    if (aEnviar.length > MAX_POR_IMPORTACION) {
      toast.error(`Se pueden guardar hasta ${MAX_POR_IMPORTACION.toLocaleString("es-AR")} productos por vez: dividí la lista.`);
      return;
    }
    setFase("guardando");
    try {
      const r = await importarProductos({ proveedorId, productos: aEnviar });
      setResultado(r);
      setFase("listo");
      toast.success(`Listo: ${r.creados} nuevos y ${r.actualizados} precios actualizados`);
    } catch (e) {
      toast.error(e.message, { duration: 8000 });
      setFase("revision");
    }
  };

  const empezarDeNuevo = () => {
    setArchivo(null);
    setHoja(null);
    setColumnas(null);
    setResultado(null);
    setExcluidas(new Set());
    setFase("inicio");
  };

  const ocupado = fase === "leyendo" || fase === "guardando";
  const titulos = hoja && filaTitulos >= 0 ? hoja.textos[filaTitulos] || [] : [];
  const cantidadColumnas = hoja ? Math.max(0, ...hoja.textos.slice(0, 50).map((f) => f.length)) : 0;
  const nombreColumna = (i) => {
    const t = (titulos[i] ?? "").toString().trim();
    return t ? `${letraColumna(i)} · ${t}` : `Columna ${letraColumna(i)}`;
  };
  const usaCosto = columnas?.costo != null && (!usarSugerido || columnas?.sugerido == null);
  const nombreProveedor = proveedores.find((p) => String(p.id) === String(proveedorId))?.nombre;

  return (
    <div className="ia-carga-container">
      {/* PANEL IZQUIERDO: archivo, columnas y precios */}
      <div className="ia-carga-panel">
        <ModoIA modo={modo} setModo={setModo} />

        <div
          className={`ia-carga-upload ap-upload ${arrastrando ? "is-dragging" : ""}`}
          onClick={() => !ocupado && document.getElementById("ie-archivo").click()}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastrando(false);
            if (!ocupado) elegirArchivo(e.dataTransfer.files?.[0]);
          }}
        >
          <input
            id="ie-archivo"
            type="file"
            accept={EXTENSIONES}
            style={{ display: "none" }}
            onChange={(e) => {
              elegirArchivo(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <i className={`fa-solid ${archivo ? "fa-file-circle-check" : "fa-file-excel"} fa-2x opacity-50`}></i>
          <div>
            <h5 className="mb-1">{archivo ? archivo.name : "Subí el Excel del proveedor"}</h5>
            <p className="small opacity-50 mb-0">
              {hoja ? `Hoja "${hoja.nombre}"` : "Con columnas de código, nombre y precio · .xlsx, .xls o .csv"}
            </p>
          </div>
        </div>

        <div className="ap-opciones">
          <label className="ap-campo">
            <span>Proveedor de los productos nuevos</span>
            <select value={proveedorId} onChange={(e) => setProveedorId(e.target.value)} disabled={ocupado}>
              <option value="">Sin proveedor</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </label>

          {hoja && columnas && (
            <fieldset className="ap-campo" disabled={ocupado}>
              <legend>Columnas del archivo</legend>
              <div className="ie-columnas">
                {CAMPOS.map((c) => (
                  <label key={c.id} className="ie-columna">
                    <span>
                      {c.texto}
                      {(c.id === "codigo" || c.id === "articulo") && " *"}
                    </span>
                    <select value={columnas[c.id] ?? ""} onChange={(e) => cambiarColumna(c.id, e.target.value)}>
                      <option value="">— No viene —</option>
                      {Array.from({ length: cantidadColumnas }, (_, i) => (
                        <option key={i} value={i}>
                          {nombreColumna(i)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label className="ie-columna">
                <span>Los títulos están en la fila</span>
                <select value={filaTitulos} onChange={(e) => setFilaTitulos(Number(e.target.value))}>
                  <option value={-1}>No tiene títulos</option>
                  {Array.from({ length: Math.min(25, hoja.textos.length) }, (_, i) => (
                    <option key={i} value={i}>
                      {hoja.primeraFila + i}
                    </option>
                  ))}
                </select>
              </label>
              {!listos && <p className="ap-aviso mb-0">Elegí al menos el código, el nombre y un precio.</p>}
            </fieldset>
          )}

          {columnas?.sugerido != null && columnas?.costo != null && (
            <label className="ie-check">
              <input type="checkbox" checked={usarSugerido} onChange={(e) => setUsarSugerido(e.target.checked)} disabled={ocupado} />
              Usar el precio sugerido cuando venga
            </label>
          )}

          {usaCosto && (
            <div className="ap-fila-campos">
              <label className="ap-campo">
                <span>Margen sobre el costo</span>
                <div className="ap-input-sufijo">
                  <input type="number" min="0" step="1" value={margen} onChange={(e) => setMargen(e.target.value)} disabled={ocupado} />
                  <span>%</span>
                </div>
              </label>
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
          )}
        </div>

        <button
          className={ocupado || !aEnviar.length || fase !== "revision" ? "btn-vacio py-3" : "btn-mas py-3"}
          onClick={guardar}
          disabled={ocupado || !aEnviar.length || fase !== "revision"}
          style={{ width: "100%", marginLeft: 0, height: "56px", fontSize: "1.05rem", borderRadius: "15px" }}
        >
          {fase === "guardando" ? (
            <>
              <Spinner animation="border" size="sm" className="me-2" />
              Guardando...
            </>
          ) : (
            <>
              <i className="fa-solid fa-floppy-disk me-2"></i>
              {aEnviar.length ? `Guardar ${aEnviar.length.toLocaleString("es-AR")} productos` : "Guardar"}
            </>
          )}
        </button>
      </div>

      {/* PANEL DERECHO: vista previa */}
      <div className="ia-carga-results ap-resultados">
        {ocupado ? (
          <div className="ap-vacio">
            <Spinner animation="border" className="custom-spinner" style={{ width: "3.5rem", height: "3.5rem" }} />
            <h4 className="mt-4 mb-1">{fase === "guardando" ? "Guardando productos" : "Leyendo la lista"}</h4>
            <p className="small opacity-75 mb-0">
              {fase === "guardando" ? `${aEnviar.length.toLocaleString("es-AR")} productos` : archivo?.name}
            </p>
          </div>
        ) : fase === "inicio" ? (
          <div className="ap-vacio opacity-75">
            <i className="fa-solid fa-file-excel fa-3x mb-3 opacity-50"></i>
            <h4 className="fw-bold">Cargá productos desde el Excel del proveedor</h4>
            <p className="small mb-0 ap-texto-ancho">
              Sin IA: la app lee las columnas de código, nombre, precio de costo o sugerido y categoría. Los productos que no
              tenés se cargan con stock 0, y de los que ya tenés (mismo código) se actualiza solo el precio. Antes de guardar
              ves todo lo que va a cambiar.
            </p>
          </div>
        ) : fase === "listo" ? (
          <div className="ap-vacio">
            <i className="fa-solid fa-circle-check fa-3x mb-3 ap-ok"></i>
            <h4 className="fw-bold">Lista cargada</h4>
            <p className="mb-1">
              {resultado.creados.toLocaleString("es-AR")} productos nuevos
              {nombreProveedor ? ` de ${nombreProveedor}` : ""} · {resultado.actualizados.toLocaleString("es-AR")} precios
              actualizados
            </p>
            <p className="small opacity-75">Los cambios quedan en Stock → Movimientos con la nota "Lista de proveedor".</p>
            <button type="button" className="ap-btn-secundario" onClick={empezarDeNuevo}>
              Subir otra lista
            </button>
          </div>
        ) : !listos ? (
          <div className="ap-vacio opacity-75">
            <i className="fa-solid fa-table-columns fa-3x mb-3 opacity-50"></i>
            <h4 className="fw-bold">Elegí las columnas</h4>
            <p className="small mb-0 ap-texto-ancho">
              Indicá a la izquierda en qué columna está el código, el nombre y el precio de costo o el sugerido.
            </p>
          </div>
        ) : (
          <>
            <div className="ap-cabecera">
              <h4 className="ticket-title mb-0">Revisá antes de guardar</h4>
              <div className="ap-chips" role="tablist">
                {PESTANAS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={pestana === p.id}
                    className={`ap-chip ap-chip-boton ${pestana === p.id ? "ie-activa" : ""} ${p.id === "problema" && conteo.problema ? "sube" : ""}`}
                    onClick={() => setPestana(p.id)}
                  >
                    {conteo[p.id].toLocaleString("es-AR")} {p.texto}
                  </button>
                ))}
              </div>
            </div>

            {pestana === "problema" && conteo.problema > 0 && (
              <p className="small opacity-75 mb-2">
                Estas filas no se guardan. Corregilas en el Excel y volvé a subirlo: lo que ya esté cargado aparece "sin cambios".
              </p>
            )}
            {pestana === "igual" && conteo.igual > 0 && (
              <p className="small opacity-75 mb-2">Ya están cargados con el mismo precio: no se tocan.</p>
            )}

            {visibles.length === 0 ? (
              <div className="ap-vacio opacity-75">
                <p className="mb-0">No hay productos en esta lista.</p>
              </div>
            ) : (
              <div className="scroll ap-tabla-scroll">
                <table className="ap-tabla">
                  <thead>
                    <tr>
                      {seleccionables && (
                        <th className="ap-col-check">
                          <input
                            type="checkbox"
                            aria-label="Seleccionar todos"
                            checked={todosTildados}
                            onChange={(e) => tildarTodos(e.target.checked)}
                          />
                        </th>
                      )}
                      <th className="num">Fila</th>
                      <th>Producto</th>
                      {pestana === "problema" ? (
                        <th>Problema</th>
                      ) : (
                        <>
                          {pestana === "cambia" && <th className="num">Actual</th>}
                          <th className="num">{pestana === "cambia" ? "Nuevo" : "Precio"}</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.slice(0, FILAS_VISIBLES).map((f) => {
                      const tildada = !excluidas.has(f.fila);
                      return (
                        <tr key={f.fila} className={seleccionables && !tildada ? "ap-off" : ""}>
                          {seleccionables && (
                            <td className="ap-col-check">
                              <input
                                type="checkbox"
                                aria-label={`Guardar ${f.articulo}`}
                                checked={tildada}
                                onChange={(e) => tildar(f.fila, e.target.checked)}
                              />
                            </td>
                          )}
                          <td className="num">{f.fila}</td>
                          <td>
                            <div className="ap-nombre">{f.actual?.articulo ?? (f.articulo || "—")}</div>
                            <div className="ap-lista">
                              <span>{f.codigo || "sin código"}</span>
                              {f.categoria && <span>· {f.categoria}</span>}
                              {f.costo != null && f.precio !== f.costo && <span>· costo {pesos(f.costo)}</span>}
                            </div>
                          </td>
                          {pestana === "problema" ? (
                            <td className="ie-problema">{f.problema}</td>
                          ) : (
                            <>
                              {pestana === "cambia" && <td className="num">{pesos(f.actual?.precio)}</td>}
                              <td className="num fw-bold">{pesos(f.precio)}</td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {visibles.length > FILAS_VISIBLES && (
                  <p className="small opacity-75 text-center my-2">
                    Se muestran las primeras {FILAS_VISIBLES} de {visibles.length.toLocaleString("es-AR")}. Se guardan todas
                    las tildadas.
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
