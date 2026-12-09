import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Spinner } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { MEDIOS, nombreMedio } from "../api/medios";
import { useCaja } from "../context/caja";
import useSesion from "../context/useSesion";
import { estadoPermiso, permitido } from "../api/http";
import { conAutorizacion } from "../api/control";
import { leerMonto } from "../api/medios";
import { formatearCantidad } from "../api/peso";
import {
  getClientes,
  crearCliente,
  actualizarCliente,
  eliminarCliente,
  getMovimientos,
  registrarPago,
} from "../api/ClienteService";
import "../style/Fiado.css";

const pesos = (n) => `$${Number(n || 0).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
const normalizar = (s) =>
  (s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

function fechaCorta(iso) {
  if (!iso) return "";
  const [d, h] = iso.split("T");
  const [y, m, dd] = d.split("-");
  const hoy = new Date();
  const mismoAnio = Number(y) === hoy.getFullYear();
  return `${dd}/${m}${mismoAnio ? "" : `/${y.slice(2)}`} ${h.slice(0, 5)}`;
}

function haceCuanto(iso) {
  if (!iso) return "sin movimientos";
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  if (dias < 30) return `hace ${dias} días`;
  const meses = Math.floor(dias / 30);
  return meses === 1 ? "hace 1 mes" : `hace ${meses} meses`;
}

// Link de WhatsApp: números argentinos sin código de país se completan con 549
function linkWhatsApp(cliente, movimientos) {
  let tel = (cliente.telefono || "").replace(/\D/g, "");
  if (!tel) return null;
  if (!tel.startsWith("54")) tel = `549${tel.replace(/^0/, "")}`;
  const lineas = movimientos
    .slice(0, 6)
    .map((m) => `- ${fechaCorta(m.fecha).split(" ")[0]} ${m.tipo === "pago" ? "Pago" : m.tipo === "devolucion" ? "Devolución" : "Compra"} ${pesos(m.monto)}`);
  const texto =
    `Hola ${cliente.nombre}! Te paso el resumen de tu cuenta.\n` +
    `Saldo pendiente: ${pesos(cliente.saldo)}\n\n` +
    (lineas.length ? `Últimos movimientos:\n${lineas.join("\n")}\n\n` : "") +
    "¡Gracias!";
  return `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`;
}

export default function CuentasFiado() {
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [seleccionadoId, setSeleccionadoId] = useState(null);
  const [movimientos, setMovimientos] = useState([]);
  const [cargandoMov, setCargandoMov] = useState(false);
  const [abiertos, setAbiertos] = useState(() => new Set());

  const [monto, setMonto] = useState("");
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);

  const [editando, setEditando] = useState(false);
  const [formNombre, setFormNombre] = useState("");
  const [formTel, setFormTel] = useState("");
  // Límite de crédito (vacío = sin límite): solo lo ve y lo cambia quien puede editar clientes
  const [formLimite, setFormLimite] = useState("");
  const sesion = useSesion();
  const admin = permitido(sesion, "CLIENTE_EDITAR");
  const crearConAutorizacion = estadoPermiso(sesion, "CLIENTE_CREAR") === "AUTORIZACION";
  const [creando, setCreando] = useState(false);

  const busquedaRef = useRef(null);
  const montoRef = useRef(null);
  // Con qué pagó: si es en efectivo y quien cobra tiene la caja abierta, suma al efectivo de su caja
  const [medioPago, setMedioPago] = useState("EFECTIVO");
  const { recargar: recargarCaja, pedirAutorizacion } = useCaja();

  const cargarClientes = useCallback(async () => {
    setError("");
    try {
      setClientes(await getClientes());
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarClientes();
    busquedaRef.current?.focus();
  }, [cargarClientes]);

  const seleccionado = clientes.find((c) => c.id === seleccionadoId) || null;

  const cargarMovimientos = useCallback(async (id) => {
    setCargandoMov(true);
    try {
      setMovimientos(await getMovimientos(id));
    } catch (e) {
      toast.error(e.message);
      setMovimientos([]);
    } finally {
      setCargandoMov(false);
    }
  }, []);

  useEffect(() => {
    setEditando(false);
    setMonto("");
    setNota("");
    setAbiertos(new Set());
    if (seleccionadoId) cargarMovimientos(seleccionadoId);
    else setMovimientos([]);
  }, [seleccionadoId, cargarMovimientos]);

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda);
    return q ? clientes.filter((c) => normalizar(c.nombre).includes(q)) : clientes;
  }, [clientes, busqueda]);

  const totalAdeudado = clientes.reduce((s, c) => s + Math.max(0, c.saldo), 0);
  const conDeuda = clientes.filter((c) => c.saldo > 0).length;

  const elegir = (id) => {
    setSeleccionadoId(id);
    setCreando(false);
    setTimeout(() => montoRef.current?.focus(), 50);
  };

  const alTeclearBusqueda = (e) => {
    if (filtrados.length === 0) return;
    const i = filtrados.findIndex((c) => c.id === seleccionadoId);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSeleccionadoId(filtrados[Math.min(i + 1, filtrados.length - 1)].id);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSeleccionadoId(filtrados[Math.max(i - 1, 0)].id);
    } else if (e.key === "Enter") {
      e.preventDefault();
      elegir(filtrados[Math.max(i, 0)].id);
    }
  };

  const pagar = async (importe) => {
    const valor = Number(String(importe).replace(",", "."));
    if (!seleccionado || !(valor > 0)) {
      toast.error("Escribí cuánto pagó");
      montoRef.current?.focus();
      return;
    }
    setGuardando(true);
    try {
      const actualizado = await registrarPago(seleccionado.id, valor, nota.trim(), medioPago);
      recargarCaja();
      setClientes((prev) => prev.map((c) => (c.id === actualizado.id ? actualizado : c)));
      toast.success(
        actualizado.saldo > 0
          ? `Pago de ${pesos(valor)} registrado. Todavía debe ${pesos(actualizado.saldo)}`
          : `Pago de ${pesos(valor)} registrado. ${actualizado.nombre} quedó al día`,
      );
      setMonto("");
      setNota("");
      setMedioPago("EFECTIVO");
      cargarMovimientos(actualizado.id);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setGuardando(false);
      montoRef.current?.focus();
    }
  };

  const guardarCliente = async (e) => {
    e.preventDefault();
    if (!formNombre.trim()) {
      toast.error("Escribí el nombre del cliente");
      return;
    }
    setGuardando(true);
    try {
      const limite = admin && formLimite.trim() !== "" ? leerMonto(formLimite) : null;
      if (limite !== null && !(limite >= 0)) {
        toast.error("Escribí un límite válido o dejalo vacío");
        return;
      }
      if (creando) {
        // Según los permisos, crear un cliente puede necesitar la autorización de un administrador o encargado
        const nuevo = await conAutorizacion(
          (autorizacion) => crearCliente(formNombre, formTel, { autorizacion, limite }),
          pedirAutorizacion,
        );
        setClientes((prev) => [...prev, nuevo]);
        setCreando(false);
        setSeleccionadoId(nuevo.id);
        toast.success(`${nuevo.nombre} agregado`);
      } else {
        const act = await actualizarCliente(seleccionado.id, formNombre, formTel, limite);
        setClientes((prev) => prev.map((c) => (c.id === act.id ? act : c)));
        setEditando(false);
        toast.success("Datos guardados");
      }
    } catch (err) {
      if (err.message !== "Sin autorización") toast.error(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async () => {
    if (!seleccionado) return;
    if (!window.confirm(`¿Borrar a ${seleccionado.nombre}? Sus ventas siguen en el Historial.`)) return;
    try {
      await eliminarCliente(seleccionado.id);
      setClientes((prev) => prev.filter((c) => c.id !== seleccionado.id));
      setSeleccionadoId(null);
      toast.success("Cliente borrado");
    } catch (e) {
      toast.error(e.message);
    }
  };

  const abrirEdicion = () => {
    setFormNombre(seleccionado.nombre);
    setFormTel(seleccionado.telefono || "");
    setFormLimite(seleccionado.limite != null ? String(seleccionado.limite) : "");
    setEditando(true);
  };

  const abrirCreacion = () => {
    setFormNombre(busqueda.trim());
    setFormTel("");
    setFormLimite("");
    setCreando(true);
    setSeleccionadoId(null);
  };

  const alternar = (id) =>
    setAbiertos((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  const wa = seleccionado ? linkWhatsApp(seleccionado, movimientos) : null;

  const formulario = (
    <form className="fiado-form" onSubmit={guardarCliente}>
      <label>
        <span>Nombre</span>
        <input autoFocus value={formNombre} onChange={(e) => setFormNombre(e.target.value)} maxLength={100} />
      </label>
      <label>
        <span>WhatsApp (opcional)</span>
        <input
          value={formTel}
          onChange={(e) => setFormTel(e.target.value)}
          inputMode="tel"
          placeholder="Ej: 11 5555-1234"
          maxLength={40}
        />
      </label>
      {admin && (
        <label>
          <span>Límite de crédito (vacío = sin límite)</span>
          <input
            value={formLimite}
            onChange={(e) => setFormLimite(e.target.value)}
            inputMode="decimal"
            placeholder="Ej: 20.000"
            maxLength={15}
          />
        </label>
      )}
      {crearConAutorizacion && creando && (
        <p className="small opacity-75 mb-0">
          <i className="fa-solid fa-user-shield me-1"></i>Un administrador o encargado tiene que autorizar el cliente nuevo.
        </p>
      )}
      <div className="fiado-form-botones">
        <button type="button" className="fiado-btn" onClick={() => (creando ? setCreando(false) : setEditando(false))}>
          Cancelar
        </button>
        <button type="submit" className="fiado-btn principal" disabled={guardando}>
          {creando ? "Agregar cliente" : "Guardar"}
        </button>
      </div>
    </form>
  );

  return (
    <div className="fiado">
      {/* LISTA DE CLIENTES */}
      <aside className="fiado-lista">
        <div className="fiado-total">
          <span>Te deben en total</span>
          <strong>{pesos(totalAdeudado)}</strong>
          <small>
            {conDeuda} {conDeuda === 1 ? "cliente con deuda" : "clientes con deuda"}
          </small>
        </div>

        <div className="fiado-buscar">
          <input
            ref={busquedaRef}
            type="text"
            placeholder="Buscar cliente"
            aria-label="Buscar cliente"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={alTeclearBusqueda}
          />
          {(!sesion || estadoPermiso(sesion, "CLIENTE_CREAR") !== "NO") && (
            <button type="button" className="fiado-btn principal" onClick={abrirCreacion} title="Agregar cliente">
              <i className="fa-solid fa-user-plus"></i>
            </button>
          )}
        </div>

        <ul className="fiado-clientes">
          {cargando ? (
            <li className="fiado-vacio">
              <Spinner animation="border" size="sm" className="custom-spinner" />
            </li>
          ) : error ? (
            <li className="fiado-vacio">
              {error}
              <button type="button" className="fiado-btn mt-2" onClick={cargarClientes}>
                Reintentar
              </button>
            </li>
          ) : filtrados.length === 0 ? (
            <li className="fiado-vacio">
              {clientes.length === 0
                ? "Todavía no hay clientes. Se crean al fiar desde la caja (F8) o con el botón +."
                : "Ningún cliente coincide."}
            </li>
          ) : (
            filtrados.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={`fiado-cliente ${c.id === seleccionadoId ? "activo" : ""}`}
                  onClick={() => elegir(c.id)}
                >
                  <span className="nombre">{c.nombre}</span>
                  <span className={`saldo num ${c.saldo > 0 ? "debe" : ""}`}>
                    {c.saldo > 0 ? pesos(c.saldo) : "al día"}
                  </span>
                  <span className="cuando">{haceCuanto(c.ultimoMovimiento)}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </aside>

      {/* CUENTA DEL CLIENTE */}
      <section className="fiado-detalle">
        {creando ? (
          <div className="fiado-tarjeta">
            <h2>Nuevo cliente</h2>
            {formulario}
          </div>
        ) : !seleccionado ? (
          <div className="fiado-vacio grande">
            <i className="fa-solid fa-book-open fa-2x mb-3 opacity-50"></i>
            <p className="fw-bold mb-1">Elegí un cliente para ver su cuenta</p>
            <p className="small opacity-75 mb-0">
              Para fiar, cargá los productos en la caja y apretá <kbd>F8</kbd>.
            </p>
          </div>
        ) : (
          <>
            <div className="fiado-tarjeta fiado-cabecera">
              {editando ? (
                formulario
              ) : (
                <>
                  <div className="fiado-identidad">
                    <h2>{seleccionado.nombre}</h2>
                    <span className="small opacity-75">
                      {seleccionado.telefono ? `WhatsApp ${seleccionado.telefono}` : "Sin WhatsApp cargado"}
                      {" · "}
                      {seleccionado.limite != null ? `Límite ${pesos(seleccionado.limite)}` : "Sin límite de crédito"}
                    </span>
                    {admin && seleccionado.creadoPor && (
                      <span className="small opacity-75">
                        Lo dio de alta {seleccionado.creadoPor}
                        {seleccionado.autorizadoPor && ` (autorizó ${seleccionado.autorizadoPor})`}
                      </span>
                    )}
                    <div className="fiado-acciones">
                      {admin && (
                        <button type="button" className="fiado-btn" onClick={abrirEdicion}>
                          <i className="fa-solid fa-pen"></i> Editar
                        </button>
                      )}
                      {wa && (
                        <a className="fiado-btn whatsapp" href={wa} target="_blank" rel="noreferrer">
                          <i className="fa-brands fa-whatsapp"></i> Enviar resumen
                        </a>
                      )}
                      {admin && seleccionado.saldo <= 0 && (
                        <button type="button" className="fiado-btn peligro" onClick={borrar}>
                          <i className="fa-solid fa-trash-can"></i> Borrar
                        </button>
                      )}
                    </div>
                  </div>
                  <div className={`fiado-saldo ${seleccionado.saldo > 0 ? "debe" : ""}`}>
                    <span>{seleccionado.saldo > 0 ? "Debe" : "Está al día"}</span>
                    <strong className="num">{pesos(Math.max(0, seleccionado.saldo))}</strong>
                    {seleccionado.limite != null && seleccionado.saldo > seleccionado.limite && (
                      <small className="fiado-pasado">Pasó su límite</small>
                    )}
                  </div>
                </>
              )}
            </div>

            <form
              className="fiado-tarjeta fiado-pago"
              onSubmit={(e) => {
                e.preventDefault();
                pagar(monto);
              }}
            >
              <h3>Registrar un pago</h3>
              <div className="fiado-pago-campos">
                <label className="monto">
                  <span>Monto</span>
                  <div className="con-signo">
                    <span>$</span>
                    <input
                      ref={montoRef}
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={monto}
                      onChange={(e) => setMonto(e.target.value)}
                      disabled={guardando}
                    />
                  </div>
                </label>
                <label className="medio">
                  <span>Pagó con</span>
                  <select
                    className="form-select"
                    value={medioPago}
                    onChange={(e) => setMedioPago(e.target.value)}
                    disabled={guardando}
                  >
                    {MEDIOS.map((m) => (
                      <option key={m.valor} value={m.valor}>
                        {m.texto}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="nota">
                  <span>Nota (opcional)</span>
                  <input
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                    placeholder="Ej: a cuenta"
                    maxLength={200}
                    disabled={guardando}
                  />
                </label>
              </div>
              <div className="fiado-pago-botones">
                <button type="submit" className="fiado-btn principal" disabled={guardando || !monto}>
                  Registrar pago
                </button>
                {seleccionado.saldo > 0 && (
                  <button
                    type="button"
                    className="fiado-btn"
                    disabled={guardando}
                    onClick={() => pagar(seleccionado.saldo)}
                  >
                    Pagó todo ({pesos(seleccionado.saldo)})
                  </button>
                )}
              </div>
            </form>

            <div className="fiado-tarjeta">
              <h3>Movimientos</h3>
              {cargandoMov ? (
                <div className="fiado-vacio">
                  <Spinner animation="border" size="sm" className="custom-spinner" />
                </div>
              ) : movimientos.length === 0 ? (
                <p className="small opacity-75 mb-0">Todavía no tiene movimientos.</p>
              ) : (
                <ul className="fiado-movimientos">
                  {movimientos.map((m) => {
                    const abierto = abiertos.has(m.id);
                    const esCompra = m.tipo === "compra";
                    return (
                      <li key={m.id} className={esCompra ? "compra" : "pago"}>
                        <button
                          type="button"
                          className="fiado-mov"
                          onClick={() => esCompra && m.items.length && alternar(m.id)}
                          aria-expanded={esCompra ? abierto : undefined}
                          disabled={!esCompra || m.items.length === 0}
                        >
                          <span className="fecha num">{fechaCorta(m.fecha)}</span>
                          <span className="desc">
                            {esCompra
                              ? m.items.length
                                ? m.items.map((it) => it.articulo).slice(0, 2).join(", ") +
                                  (m.items.length > 2 ? ` y ${m.items.length - 2} más` : "")
                                : "Compra"
                              : m.tipo === "devolucion"
                                ? `Devolución${m.nota ? ` · ${m.nota}` : ""}`
                                : `Pago${m.medioPago ? ` · ${nombreMedio(m.medioPago)}` : ""}${m.nota ? ` · ${m.nota}` : ""}`}
                            {m.usuario && <small className="fiado-quien"> · {m.usuario}</small>}
                          </span>
                          <span className="monto num">
                            {esCompra ? "+" : "−"}
                            {pesos(m.monto)}
                          </span>
                          {esCompra && m.items.length > 0 && (
                            <i className={`fa-solid fa-chevron-${abierto ? "up" : "down"} flecha`}></i>
                          )}
                        </button>
                        {abierto && (
                          <ul className="fiado-items">
                            {m.items.map((it) => (
                              <li key={it.id}>
                                <span>
                                  {formatearCantidad(it.cantidad, it.porPeso)} × {it.articulo}
                                </span>
                                <span className="num">{pesos(it.subtotal)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
