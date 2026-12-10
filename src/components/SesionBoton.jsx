import { getCajaActual } from "../api/CajaService";
import { useEffect, useRef, useState } from "react";
import { EVENTO_PANEL } from "../ayuda/destino";
import { Modal } from "react-bootstrap";
import { toast } from "react-hot-toast";
import {
  EVENTO_AUTH_REQUERIDA,
  alCambiarSesion,
  NOMBRES_ROL,
  esAdmin,
  leerSesion,
  login,
  logout,
  refrescarPermisos,
} from "../api/http";
import UsuariosModal from "./UsuariosModal";
import PermisosModal from "./PermisosModal";
import NegocioModal from "./NegocioModal";
import "../style/Sesion.css";

// Botón flotante de sesión. Sin sesión, la app es una demo de solo lectura:
// al intentar un cambio, el backend responde 401 y se abre este login.
export default function SesionBoton() {
  const [sesion, setSesion] = useState(leerSesion);
  const [abierto, setAbierto] = useState(false);
  // Con sesión iniciada: menú (quién está, usuarios, datos del negocio, salir) y sus pantallas
  const [menu, setMenu] = useState(false);
  const [verUsuarios, setVerUsuarios] = useState(false);
  const [verNegocio, setVerNegocio] = useState(false);
  const [verPermisos, setVerPermisos] = useState(false);
  const [usuario, setUsuario] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const inputUsuario = useRef(null);

  useEffect(() => alCambiarSesion(() => setSesion(leerSesion())), []);

  // La ayuda (o el chat) puede pedir abrir un panel de administración: "usuarios", "permisos" o "negocio"
  useEffect(() => {
    const abrirPanel = (e) => {
      const actual = leerSesion();
      if (!actual) {
        // En la demo: se pide entrar (como administrador, si era un panel de administración)
        if (e.detail !== "login") {
          toast("Eso lo configura el administrador: iniciá sesión con su usuario.", { icon: "🔒", id: "panel-admin" });
        }
        setAbierto(true);
        return;
      }
      if (!esAdmin(actual)) {
        if (e.detail !== "login") toast("Eso lo maneja un administrador.", { icon: "🔒", id: "panel-admin" });
        return;
      }
      setMenu(false);
      if (e.detail === "usuarios") setVerUsuarios(true);
      else if (e.detail === "permisos") setVerPermisos(true);
      else if (e.detail === "negocio") setVerNegocio(true);
    };
    window.addEventListener(EVENTO_PANEL, abrirPanel);
    return () => window.removeEventListener(EVENTO_PANEL, abrirPanel);
  }, []);

  // El administrador puede cambiar roles y permisos con la app abierta: se releen al abrir la app y al volver a ella
  useEffect(() => {
    refrescarPermisos({ forzar: true });
    const alVolver = () => refrescarPermisos();
    window.addEventListener("focus", alVolver);
    return () => window.removeEventListener("focus", alVolver);
  }, []);

  useEffect(() => {
    const pedirLogin = () => {
      setAbierto((yaAbierto) => {
        if (!yaAbierto) {
          toast("Demo de solo lectura: iniciá sesión para hacer cambios.", { icon: "🔒", id: "auth-requerida" });
        }
        return true;
      });
    };
    window.addEventListener(EVENTO_AUTH_REQUERIDA, pedirLogin);
    return () => window.removeEventListener(EVENTO_AUTH_REQUERIDA, pedirLogin);
  }, []);

  const cerrar = () => {
    setAbierto(false);
    setContrasena("");
    setError("");
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setError("");
    try {
      const data = await login(usuario.trim(), contrasena);
      toast.success(`Sesión iniciada como ${data.usuario}`);
      cerrar();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  const alClickear = () => {
    if (sesion) setMenu(true);
    else setAbierto(true);
  };

  const salir = async () => {
    setMenu(false);
    // Hay un solo cajón: con la caja abierta, nadie más puede abrir la suya hasta que se cierre contando
    let caja = null;
    try {
      caja = await getCajaActual();
    } catch {
      /* sin conexión: se sale igual */
    }
    if (
      caja &&
      !window.confirm(
        "Tu caja sigue abierta.\n\nSi terminó tu turno, cerrala antes de salir (barra de caja → Ver / cerrar): " +
          "mientras esté abierta nadie más puede abrir la suya.\n\n¿Salir igual y dejarla abierta? (por ejemplo, un relevo corto)",
      )
    ) {
      return;
    }
    logout();
    toast("Sesión cerrada: la app queda en modo solo lectura.", { icon: "🔒" });
  };

  const rolTexto = NOMBRES_ROL[sesion?.rol] ?? "Sin rol";

  return (
    <>
      <button
        type="button"
        className={`sesion-btn ${sesion ? "sesion-activa" : ""}`}
        title={
          sesion
            ? esAdmin(sesion)
              ? `Sesión: ${sesion.usuario} (${rolTexto}) · usuarios, permisos y datos del negocio`
              : `Sesión: ${sesion.usuario} (${rolTexto}) · cerrar sesión`
            : "Iniciar sesión (sin sesión la demo es de solo lectura)"
        }
        aria-label={sesion ? "Sesión" : "Iniciar sesión"}
        onClick={alClickear}
      >
        <i className={`fa-solid ${sesion ? "fa-unlock" : "fa-lock"}`}></i>
      </button>

      <Modal show={abierto} onHide={cerrar} centered onEntered={() => inputUsuario.current?.focus()}>
        <form onSubmit={enviar} className="sesion-form">
          <Modal.Header closeButton>
            <Modal.Title>Iniciar sesión</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p className="sesion-ayuda">
              Sin sesión podés recorrer la app y consultar todo. Para crear, editar, borrar o vender, iniciá sesión.
            </p>
            <label className="form-label" htmlFor="sesion-usuario">Usuario</label>
            <input
              id="sesion-usuario"
              ref={inputUsuario}
              className="form-control mb-3"
              autoComplete="username"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              required
            />
            <label className="form-label" htmlFor="sesion-contrasena">Contraseña</label>
            <input
              id="sesion-contrasena"
              type="password"
              className="form-control"
              autoComplete="current-password"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              required
            />
            {error && <div className="sesion-error" role="alert">{error}</div>}
          </Modal.Body>
          <Modal.Footer>
            <button type="button" className="btn btn-outline-secondary" onClick={cerrar}>
              Cancelar
            </button>
            <button type="submit" className="btn sesion-entrar" disabled={enviando}>
              {enviando ? "Entrando..." : "Entrar"}
            </button>
          </Modal.Footer>
        </form>
      </Modal>

      <Modal show={menu} onHide={() => setMenu(false)} centered size="sm">
        <Modal.Header closeButton>
          <Modal.Title className="usuarios-titulo">Sesión</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-1">
            <i className="fa-regular fa-circle-user me-2"></i>
            <strong>{sesion?.usuario}</strong>
          </p>
          <p className="sesion-ayuda">{rolTexto}</p>
          <div className="d-grid gap-2">
            {esAdmin(sesion) && (
              <button
                type="button"
                className="btn sesion-entrar"
                onClick={() => {
                  setMenu(false);
                  setVerUsuarios(true);
                }}
              >
                <i className="fa-solid fa-users me-2"></i>Usuarios
              </button>
            )}
            {esAdmin(sesion) && (
              <button
                type="button"
                className="btn sesion-entrar"
                onClick={() => {
                  setMenu(false);
                  setVerPermisos(true);
                }}
              >
                <i className="fa-solid fa-user-shield me-2"></i>Permisos
              </button>
            )}
            {esAdmin(sesion) && (
              <button
                type="button"
                className="btn sesion-entrar"
                onClick={() => {
                  setMenu(false);
                  setVerNegocio(true);
                }}
              >
                <i className="fa-solid fa-store me-2"></i>Datos del negocio
              </button>
            )}
            <button type="button" className="btn btn-outline-secondary" onClick={salir}>
              <i className="fa-solid fa-right-from-bracket me-2"></i>Cerrar sesión
            </button>
          </div>
        </Modal.Body>
      </Modal>

      <UsuariosModal
        show={verUsuarios && esAdmin(sesion)}
        onHide={() => setVerUsuarios(false)}
        usuarioActual={sesion?.usuario}
      />

      <NegocioModal show={verNegocio && esAdmin(sesion)} onHide={() => setVerNegocio(false)} />

      <PermisosModal show={verPermisos && esAdmin(sesion)} onHide={() => setVerPermisos(false)} />
    </>
  );
}
