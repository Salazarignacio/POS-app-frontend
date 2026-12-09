import { useState } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { refrescarPermisos } from "../api/http";
import { cambiosDe, getPermisos, guardarPermisos, restablecerPermisos } from "../api/PermisoService";
import "../style/Sesion.css";

const ROLES = [
  { valor: "CAJERO", texto: "Cajero" },
  { valor: "ENCARGADO", texto: "Encargado" },
];

const ESTADOS = [
  { valor: "PERMITIDO", texto: "Permitido" },
  { valor: "AUTORIZACION", texto: "Con autorización" },
  { valor: "NO", texto: "No" },
];

/**
 * Qué puede hacer cada rol (solo administradores). El administrador puede todo, siempre.
 * - Permitido: lo hace solo (si la acción tiene tope, por encima del tope pide autorización).
 * - Con autorización: un administrador o encargado lo autoriza en la caja, para esa operación sola.
 *   Solo para operaciones de mostrador; las pantallas y tareas de oficina están permitidas o no.
 * - No: no lo puede hacer.
 * Un encargado solo puede autorizar lo que él mismo tiene "Permitido".
 */
export default function PermisosModal({ show, onHide }) {
  const [grilla, setGrilla] = useState([]);
  // Lo que se está editando: { "CAJERO:CAJA_RETIRO": { estado, tope } }
  const [borrador, setBorrador] = useState({});
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const usar = (filas) => {
    setGrilla(filas);
    const b = {};
    for (const f of filas) {
      for (const { valor } of ROLES) {
        const tope = f[valor].tope;
        b[`${valor}:${f.accion}`] = { estado: f[valor].estado, tope: tope == null ? "" : String(tope).replace(".", ",") };
      }
    }
    setBorrador(b);
  };

  const cargar = async () => {
    setCargando(true);
    try {
      usar(await getPermisos());
    } catch (e) {
      toast.error(e.message);
    } finally {
      setCargando(false);
    }
  };

  const cambios = cambiosDe(grilla, borrador);

  const cambiar = (rol, accion, datos) =>
    setBorrador((b) => ({ ...b, [`${rol}:${accion}`]: { ...b[`${rol}:${accion}`], ...datos } }));

  const guardar = async () => {
    if (cambios.length === 0) return;
    if (cambios.some((c) => Number.isNaN(c.tope) || c.tope < 0)) {
      toast.error("Revisá los topes: escribí un número o dejalo vacío (sin límite)");
      return;
    }
    setGuardando(true);
    try {
      usar(await guardarPermisos(cambios));
      refrescarPermisos({ forzar: true });
      toast.success(cambios.length === 1 ? "Permiso guardado" : `${cambios.length} permisos guardados`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const restablecer = async () => {
    if (!window.confirm("¿Volver todos los permisos de cajeros y encargados a los valores por defecto?")) return;
    setGuardando(true);
    try {
      usar(await restablecerPermisos());
      refrescarPermisos({ forzar: true });
      toast.success("Permisos restablecidos");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const cerrar = () => {
    if (cambios.length > 0 && !window.confirm("Hay cambios sin guardar. ¿Salir igual?")) return;
    onHide();
  };

  const grupos = [...new Set(grilla.map((f) => f.grupo))];

  const celda = (fila, rol) => {
    const clave = `${rol}:${fila.accion}`;
    const b = borrador[clave] || fila[rol];
    const cambiado = cambios.some((c) => c.rol === rol && c.accion === fila.accion);
    const porDefecto = ESTADOS.find((e) => e.valor === fila[rol].porDefecto)?.texto;
    return (
      <td key={rol} className={cambiado ? "permisos-cambiado" : ""}>
        <select
          className="form-select form-select-sm"
          aria-label={`${fila.descripcion}: ${rol === "CAJERO" ? "cajero" : "encargado"}`}
          title={`Por defecto: ${porDefecto}`}
          value={b.estado}
          onChange={(e) => cambiar(rol, fila.accion, { estado: e.target.value })}
        >
          {ESTADOS.filter((e) => e.valor !== "AUTORIZACION" || fila.admiteAutorizacion).map((e) => (
            <option key={e.valor} value={e.valor}>
              {e.texto}
            </option>
          ))}
        </select>
        {fila.tope && b.estado === "PERMITIDO" && (
          <label className="permisos-tope">
            <span>Hasta {fila.tope === "PESOS" ? "$" : "%"}</span>
            <input
              className="form-control form-control-sm"
              inputMode="decimal"
              placeholder="sin límite"
              value={b.tope ?? ""}
              onChange={(e) => cambiar(rol, fila.accion, { tope: e.target.value })}
            />
          </label>
        )}
      </td>
    );
  };

  return (
    <Modal show={show} onHide={cerrar} onEnter={cargar} centered size="lg" scrollable>
      <Modal.Header closeButton>
        <Modal.Title className="usuarios-titulo">Permisos</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="sesion-ayuda">
          El administrador puede todo. Para cajeros y encargados elegí qué pueden hacer: <strong>Permitido</strong> (lo
          hacen solos; si hay tope, por encima del tope piden autorización), <strong>Con autorización</strong> (un
          administrador o encargado lo autoriza en la caja, para esa operación sola) o <strong>No</strong>. Un encargado
          solo autoriza lo que él tiene permitido. Los cambios valen al instante.
        </p>
        {cargando && grilla.length === 0 ? (
          <p className="sesion-ayuda">Cargando...</p>
        ) : (
          <table className="usuarios-tabla permisos-tabla">
            <thead>
              <tr>
                <th>Acción</th>
                {ROLES.map((r) => (
                  <th key={r.valor}>{r.texto}</th>
                ))}
              </tr>
            </thead>
            {grupos.map((g) => (
              <tbody key={g}>
                <tr className="permisos-grupo">
                  <td colSpan={3}>{g}</td>
                </tr>
                {grilla
                  .filter((f) => f.grupo === g)
                  .map((f) => (
                    <tr key={f.accion}>
                      <td>{f.descripcion}</td>
                      {ROLES.map((r) => celda(f, r.valor))}
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        )}
      </Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn btn-outline-secondary me-auto" onClick={restablecer} disabled={guardando}>
          Valores por defecto
        </button>
        <button type="button" className="btn btn-outline-secondary" onClick={cerrar}>
          Cerrar
        </button>
        <button type="button" className="btn sesion-entrar" onClick={guardar} disabled={guardando || cambios.length === 0}>
          {guardando ? "Guardando..." : cambios.length ? `Guardar (${cambios.length})` : "Guardar"}
        </button>
      </Modal.Footer>
    </Modal>
  );
}
