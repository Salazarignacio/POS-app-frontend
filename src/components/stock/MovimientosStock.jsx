import { useCallback, useEffect, useMemo, useState } from "react";
import { Spinner } from "react-bootstrap";
import { pesos } from "../../api/medios";
import { formatearDiferencia } from "../../api/peso";
import { TIPOS, plural } from "../../api/stock";
import { getConteo, getConteos, getMovimientos } from "../../api/StockService";
import ResultadoConteo from "./ResultadoConteo";

function isoLocal(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function sumarDias(iso, dias) {
  const [y, m, d] = iso.split("-").map(Number);
  return isoLocal(new Date(y, m - 1, d + dias));
}
const fechaHora = (f) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)} ${f.slice(11, 16)}` : "");

const RANGOS = [
  { dias: 1, texto: "Hoy" },
  { dias: 7, texto: "7 días" },
  { dias: 30, texto: "30 días" },
];

/** Registro de cada cambio de stock y precio, y los conteos con su faltante. */
export default function MovimientosStock() {
  const hoy = isoLocal(new Date());
  const [dias, setDias] = useState(7);
  const [tipo, setTipo] = useState("");
  const [filtro, setFiltro] = useState("");
  const [movimientos, setMovimientos] = useState([]);
  const [conteos, setConteos] = useState([]);
  const [conteoAbierto, setConteoAbierto] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const desde = sumarDias(hoy, -(dias - 1));

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      const [movs, cs] = await Promise.all([getMovimientos(desde, hoy, tipo), getConteos(desde, hoy)]);
      setMovimientos(movs);
      setConteos(cs);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, [desde, hoy, tipo]);

  useEffect(() => {
    let vigente = true;
    Promise.all([getMovimientos(desde, hoy, tipo), getConteos(desde, hoy)])
      .then(([movs, cs]) => {
        if (!vigente) return;
        setMovimientos(movs);
        setConteos(cs);
        setError("");
      })
      .catch((e) => vigente && setError(e.message))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [desde, hoy, tipo]);

  const visibles = useMemo(() => {
    const t = filtro.trim().toLowerCase();
    if (!t) return movimientos;
    return movimientos.filter(
      (m) =>
        (m.articulo || "").toLowerCase().includes(t) ||
        (m.codigo || "").toLowerCase().includes(t) ||
        (m.usuario || "").toLowerCase().includes(t),
    );
  }, [movimientos, filtro]);

  const abrirConteo = async (id) => {
    try {
      setConteoAbierto(await getConteo(id));
    } catch (e) {
      setError(e.message);
    }
  };

  if (conteoAbierto) {
    return (
      <div className="stock-vista">
        <button type="button" className="btn btn-outline-secondary align-self-start" onClick={() => setConteoAbierto(null)}>
          <i className="fa-solid fa-arrow-left me-2"></i>Volver
        </button>
        <h3 className="stock-subtitulo">
          Conteo del {fechaHora(conteoAbierto.fecha)} · {conteoAbierto.usuario}
          {conteoAbierto.nota && ` · ${conteoAbierto.nota}`}
        </h3>
        <ResultadoConteo conteo={conteoAbierto} />
      </div>
    );
  }

  return (
    <div className="stock-vista">
      <div className="stock-filtros">
        <div className="historial-rangos" role="group" aria-label="Período">
          {RANGOS.map((r) => (
            <button
              key={r.dias}
              type="button"
              className={dias === r.dias ? "activo" : ""}
              aria-pressed={dias === r.dias}
              onClick={() => {
                setCargando(true);
                setDias(r.dias);
              }}
            >
              {r.texto}
            </button>
          ))}
        </div>
        <select
          className="form-select stock-select"
          aria-label="Tipo de movimiento"
          value={tipo}
          onChange={(e) => {
            setCargando(true);
            setTipo(e.target.value);
          }}
        >
          <option value="">Todos los movimientos</option>
          {Object.entries(TIPOS).map(([valor, t]) => (
            <option key={valor} value={valor}>
              {t.texto}
            </option>
          ))}
        </select>
        <input
          className="form-control stock-filtro"
          placeholder="Filtrar por producto o usuario"
          aria-label="Filtrar"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
        />
        <button type="button" className="btn btn-outline-secondary" onClick={cargar} title="Actualizar">
          <i className="fa-solid fa-rotate"></i>
        </button>
      </div>

      {error && <p className="caja-error">{error}</p>}

      {conteos.length > 0 && (
        <section>
          <h3 className="stock-subtitulo">Conteos</h3>
          <ul className="stock-conteos">
            {conteos.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => abrirConteo(c.id)}>
                  <span className="hora">{fechaHora(c.fecha)}</span>
                  <span>
                    {c.nota || "Conteo"} <small>· {c.usuario} · {plural(c.productos, "producto", "productos")}</small>
                  </span>
                  <span className={`num ${c.montoFaltante > 0 ? "falta" : "justo"}`}>
                    {c.montoFaltante > 0 ? `Faltan ${pesos(c.montoFaltante)}` : "Sin faltantes"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="stock-subtitulo">Movimientos</h3>
        {cargando ? (
          <div className="text-center py-4">
            <Spinner animation="border" size="sm" />
          </div>
        ) : visibles.length === 0 ? (
          <p className="stock-vacio">No hay movimientos en este período.</p>
        ) : (
          <table className="stock-tabla stock-movimientos">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Producto</th>
                <th>Tipo</th>
                <th className="num">Cantidad</th>
                <th className="num">Stock</th>
                <th className="num">Precio</th>
                <th>Usuario</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((m) => {
                const t = TIPOS[m.tipo] || { texto: m.tipo, clase: "" };
                return (
                  <tr key={m.id}>
                    <td className="hora">{fechaHora(m.fecha)}</td>
                    <td>
                      {m.articulo}
                      <small>{m.codigo}</small>
                    </td>
                    <td>
                      <span className={`stock-tipo ${t.clase}`}>{t.texto}</span>
                    </td>
                    <td className={`num ${m.cantidad < 0 ? "falta" : m.cantidad > 0 ? "justo" : ""}`}>
                      {formatearDiferencia(m.cantidad)}
                    </td>
                    <td className={`num ${m.stockDespues < 0 ? "falta" : ""}`}>
                      {m.stockAntes != null ? `${m.stockAntes} → ${m.stockDespues}` : ""}
                    </td>
                    <td className="num">
                      {m.precioDespues != null && m.precioAntes != null && m.tipo !== "CONTEO"
                        ? `${pesos(m.precioAntes)} → ${pesos(m.precioDespues)}`
                        : ""}
                    </td>
                    <td>{m.usuario}</td>
                    <td className="detalle">
                      {m.ventaId ? `Venta #${m.ventaId}` : ""}
                      {m.nota || ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {visibles.length >= 2000 && (
          <p className="caja-ayuda">Se muestran los últimos 2000. Elegí un período más corto o un tipo.</p>
        )}
      </section>
    </div>
  );
}
