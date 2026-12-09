import { useEffect, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { actualizarUsuario, crearUsuario, getUsuarios } from "../api/UsuarioService";

const ROLES = [
  { valor: "CAJERO", texto: "Cajero" },
  { valor: "ENCARGADO", texto: "Encargado" },
  { valor: "ADMIN", texto: "Administrador" },
];
const TEXTO_ROL = Object.fromEntries(ROLES.map((r) => [r.valor, r.texto.toLowerCase()]));

// Alta y administración de usuarios (solo administradores).
// Los usuarios no se borran: se desactivan, porque las ventas guardan su nombre.
export default function UsuariosModal({ show, onHide, usuarioActual }) {
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [nuevo, setNuevo] = useState({ nombre: "", contrasena: "", rol: "CAJERO" });
  const [creando, setCreando] = useState(false);
  // id del usuario al que se le está cambiando la contraseña, y la contraseña escrita
  const [cambiandoClave, setCambiandoClave] = useState(null);
  const [claveNueva, setClaveNueva] = useState("");
  const inputNombre = useRef(null);

  const cargar = async () => {
    setCargando(true);
    try {
      setUsuarios(await getUsuarios());
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (show) cargar();
  }, [show]);

  const crear = async (e) => {
    e.preventDefault();
    if (creando) return;
    setCreando(true);
    try {
      const u = await crearUsuario(nuevo.nombre.trim(), nuevo.contrasena, nuevo.rol);
      toast.success(`Usuario ${u.nombre} creado`);
      setNuevo({ nombre: "", contrasena: "", rol: "CAJERO" });
      inputNombre.current?.focus();
      cargar();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreando(false);
    }
  };

  const cambiar = async (u, cambios, mensaje) => {
    try {
      const actualizado = await actualizarUsuario(u.id, cambios);
      setUsuarios((lista) => lista.map((x) => (x.id === u.id ? actualizado : x)));
      toast.success(mensaje);
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    }
  };

  const guardarClave = async (u) => {
    if (await cambiar(u, { contrasena: claveNueva }, `Contraseña de ${u.nombre} cambiada`)) {
      setCambiandoClave(null);
      setClaveNueva("");
    }
  };

  const esYo = (u) => u.nombre.toLowerCase() === (usuarioActual || "").toLowerCase();

  return (
    <Modal show={show} onHide={onHide} centered size="lg" onEntered={() => inputNombre.current?.focus()}>
      <Modal.Header closeButton>
        <Modal.Title className="usuarios-titulo">Usuarios</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="sesion-ayuda">
          Un <strong>administrador</strong> puede todo. Lo que pueden hacer un <strong>encargado</strong> y un{" "}
          <strong>cajero</strong> se elige en <em>Permisos</em> (por defecto, el encargado maneja productos, stock y
          autoriza en la caja; el cajero vende, fía y cobra). Cada venta queda registrada con el usuario que la hizo.
        </p>

        <form className="usuarios-nuevo" onSubmit={crear}>
          <input
            ref={inputNombre}
            className="form-control"
            placeholder="Nombre de usuario"
            aria-label="Nombre de usuario"
            autoComplete="off"
            value={nuevo.nombre}
            onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })}
            required
          />
          <input
            type="password"
            className="form-control"
            placeholder="Contraseña (mínimo 6)"
            aria-label="Contraseña"
            autoComplete="new-password"
            minLength={6}
            value={nuevo.contrasena}
            onChange={(e) => setNuevo({ ...nuevo, contrasena: e.target.value })}
            required
          />
          <select
            className="form-select"
            aria-label="Rol"
            value={nuevo.rol}
            onChange={(e) => setNuevo({ ...nuevo, rol: e.target.value })}
          >
            {ROLES.map((r) => (
              <option key={r.valor} value={r.valor}>
                {r.texto}
              </option>
            ))}
          </select>
          <button type="submit" className="btn sesion-entrar" disabled={creando}>
            {creando ? "Creando..." : "Crear"}
          </button>
        </form>

        {cargando && usuarios.length === 0 ? (
          <p className="sesion-ayuda mt-3">Cargando...</p>
        ) : usuarios.length === 0 ? (
          <p className="sesion-ayuda mt-3">Todavía no hay usuarios. Creá uno para cada cajero.</p>
        ) : (
          <table className="usuarios-tabla">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Rol</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id} className={u.activo ? "" : "inactivo"}>
                  <td>
                    {u.nombre}
                    {esYo(u) && <small className="usuarios-yo"> (vos)</small>}
                  </td>
                  <td>
                    <select
                      className="form-select form-select-sm"
                      aria-label={`Rol de ${u.nombre}`}
                      value={u.rol}
                      disabled={esYo(u)}
                      onChange={(e) => cambiar(u, { rol: e.target.value }, `${u.nombre} ahora es ${TEXTO_ROL[e.target.value]}`)}
                    >
                      {ROLES.map((r) => (
                        <option key={r.valor} value={r.valor}>
                          {r.texto}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`btn btn-sm ${u.activo ? "btn-outline-secondary" : "btn-outline-success"}`}
                      disabled={esYo(u)}
                      title={u.activo ? "No va a poder entrar más" : "Vuelve a poder entrar"}
                      onClick={() =>
                        cambiar(u, { activo: !u.activo }, `${u.nombre} ${u.activo ? "desactivado" : "activado"}`)
                      }
                    >
                      {u.activo ? "Desactivar" : "Activar"}
                    </button>
                  </td>
                  <td>
                    {cambiandoClave === u.id ? (
                      <form
                        className="usuarios-clave"
                        onSubmit={(e) => {
                          e.preventDefault();
                          guardarClave(u);
                        }}
                      >
                        <input
                          type="password"
                          className="form-control form-control-sm"
                          placeholder="Nueva contraseña"
                          aria-label={`Nueva contraseña de ${u.nombre}`}
                          autoComplete="new-password"
                          minLength={6}
                          autoFocus
                          value={claveNueva}
                          onChange={(e) => setClaveNueva(e.target.value)}
                          required
                        />
                        <button type="submit" className="btn btn-sm sesion-entrar">
                          Guardar
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => {
                            setCambiandoClave(null);
                            setClaveNueva("");
                          }}
                        >
                          Cancelar
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => {
                          setCambiandoClave(u.id);
                          setClaveNueva("");
                        }}
                      >
                        Cambiar contraseña
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Modal.Body>
    </Modal>
  );
}
