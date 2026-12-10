import { useEffect, useContext } from "react";
import { pedirLogin } from "../ayuda/destino";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { SelectedIds } from "../context/SelectedIds";
import { SmartImportContext } from "../context/smartImport";
import useSesion from "../context/useSesion";
import { permitido } from "../api/http";
import AvisoBackup from "../components/AvisoBackup";
import "../style/Style.css";

// Pestañas que dependen de los permisos del rol (el administrador las ve todas)
const PERMISO_DE = {
  "/edicion": (s) => permitido(s, "PRODUCTO_EDITAR") || permitido(s, "PRODUCTO_BORRAR"),
  "/import": (s) => permitido(s, "PRODUCTO_EDITAR"),
  "/destroy": (s) => permitido(s, "PRODUCTO_BORRAR"),
  "/historial": (s) => permitido(s, "VENTAS_VER") || permitido(s, "CAJAS_VER"),
  "/stock": (s) => ["STOCK_CONTEO", "STOCK_ENTRADA", "STOCK_VER"].some((a) => permitido(s, a)),
};

/** ¿La sesión puede ver la pestaña? Sin sesión (demo de solo lectura) se ven todas. */
const puedeVer = (sesion, ruta) => !sesion || !PERMISO_DE[ruta] || PERMISO_DE[ruta](sesion);

export default function MainPage({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSelectedProducts } = useContext(SelectedIds);
  const { loading: aiLoading } = useContext(SmartImportContext);
  const sesion = useSesion();
  const ver = (ruta) => puedeVer(sesion, ruta);

  // Si alguien entra (o queda, porque le cambiaron los permisos) en una pestaña que no puede ver, vuelve a Ventas
  useEffect(() => {
    if (!puedeVer(sesion, location.pathname)) navigate("/", { replace: true });
  }, [sesion, location.pathname, navigate]);

  // Limpiar selección al cambiar de sección
  useEffect(() => {
    setSelectedProducts([]);
  }, [location.pathname, setSelectedProducts]);

  // En celular las pestañas se deslizan de costado: se lleva la activa a la vista
  useEffect(() => {
    document
      .querySelector(".tabs-header .tab-active")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [location.pathname]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Cada pestaña usa la tecla F de su posición (F1 = primera pestaña, F2 = segunda...).
      // F5 también se usa, así que dentro de la app no recarga la página (Ctrl+R sí).
      const routes = {
        F1: "/",
        F2: "/edicion",
        F3: "/historial",
        F4: "/fiado",
        F5: "/import",
        F6: "/stock",
      };

      if (routes[e.key]) {
        e.preventDefault(); // Prevenir ayuda de Windows (F1), etc.
        if (!puedeVer(sesion, routes[e.key])) return;
        navigate(routes[e.key]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate, sesion]);

  return (
    <div className="app-layout">
      {/* NAVEGACIÓN ESTILO FOLDER TABS */}
      <nav className="tabs-header">
        <NavLink
          to="/"
          title="Ventas (F1)"
          className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
        >
          <span className="tab-label">Ventas<kbd className="tab-tecla">F1</kbd></span>
        </NavLink>

        {ver("/edicion") && (
          <NavLink
            to="/edicion"
            title="Edición (F2)"
            className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
          >
            <span className="tab-label">Edición<kbd className="tab-tecla">F2</kbd></span>
          </NavLink>
        )}

        {ver("/historial") && (
          <NavLink
            to="/historial"
            title="Historial de ventas (F3)"
            className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
          >
            <span className="tab-label">Historial<kbd className="tab-tecla">F3</kbd></span>
          </NavLink>
        )}

        <NavLink
          to="/fiado"
          title="Fiado: cuentas de clientes (F4)"
          className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
        >
          <span className="tab-label">Fiado<kbd className="tab-tecla">F4</kbd></span>
        </NavLink>

        {ver("/import") && (
          <NavLink
            to="/import"
            title="IA Carga (F5)"
            className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
          >
            <span className="tab-label d-flex align-items-center gap-2">
              IA Carga<kbd className="tab-tecla">F5</kbd>
              {aiLoading && (
                <span className="spinner-border spinner-border-sm custom-spinner" style={{ width: "12px", height: "12px", borderWidth: "2px" }} role="status"></span>
              )}
            </span>
          </NavLink>
        )}
        {ver("/stock") && (
          <NavLink
            to="/stock"
            title="Control de stock: conteos, entradas y movimientos (F6)"
            className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
          >
            <span className="tab-label">Stock<kbd className="tab-tecla">F6</kbd></span>
          </NavLink>
        )}
        <AvisoBackup />
        {!sesion && (
          <button
            type="button"
            className="demo-aviso"
            onClick={pedirLogin}
            title="Sin sesión se puede recorrer todo. Para vender o cambiar algo, iniciá sesión."
          >
            <i className="fa-solid fa-eye" aria-hidden="true"></i>
            <span>Demo · solo lectura</span>
            <strong>Iniciar sesión</strong>
          </button>
        )}
      </nav>

      {/* PANEL DE CONTENIDO (FUSIÓN CON SOLAPA ACTIVA) */}
      <main className="panel-content">
        {children}
      </main>
    </div>
  );
}

