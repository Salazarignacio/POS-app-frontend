import { useEffect, useContext } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { SelectedIds } from "../context/SelectedIds";
import { SmartImportContext } from "../context/smartImport";
import useSesion from "../context/useSesion";
import { esCajero } from "../api/http";
import "../style/Style.css";

// Pestañas que un cajero no ve: editar productos, ver el historial de ventas, la carga con IA y el control de stock
const SOLO_ADMIN = ["/edicion", "/historial", "/import", "/destroy", "/stock"];

export default function MainPage({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSelectedProducts } = useContext(SelectedIds);
  const { loading: aiLoading } = useContext(SmartImportContext);
  const cajero = esCajero(useSesion());

  // Si un cajero entra (o queda) en una pestaña de administrador, vuelve a Ventas
  useEffect(() => {
    if (cajero && SOLO_ADMIN.includes(location.pathname)) navigate("/", { replace: true });
  }, [cajero, location.pathname, navigate]);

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
        F3: "/balance",
        F4: "/historial",
        F5: "/fiado",
        F6: "/import",
        F7: "/stock",
      };

      if (routes[e.key]) {
        e.preventDefault(); // Prevenir ayuda de Windows (F1), etc.
        if (cajero && SOLO_ADMIN.includes(routes[e.key])) return;
        navigate(routes[e.key]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate, cajero]);

  return (
    <div className="app-layout">
      {/* NAVEGACIÓN ESTILO FOLDER TABS */}
      <nav className="tabs-header">
        <NavLink
          to="/"
          title="Ventas (F1)"
          className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
        >
          <span className="tab-label">Ventas</span>
        </NavLink>

        {!cajero && (
          <NavLink
            to="/edicion"
            title="Edición (F2)"
            className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
          >
            <span className="tab-label">Edición </span>
          </NavLink>
        )}

        <NavLink
          to="/balance"
          title="Balance (F3)"
          className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
        >
          <span className="tab-label">Balance</span>
        </NavLink>

        {!cajero && (
          <NavLink
            to="/historial"
            title="Historial de ventas (F4)"
            className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
          >
            <span className="tab-label">Historial</span>
          </NavLink>
        )}

        <NavLink
          to="/fiado"
          title="Fiado: cuentas de clientes (F5)"
          className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
        >
          <span className="tab-label">Fiado</span>
        </NavLink>

        {!cajero && (
          <NavLink
            to="/import"
            title="IA Carga (F6)"
            className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
          >
            <span className="tab-label d-flex align-items-center gap-2">
              IA Carga
              {aiLoading && (
                <span className="spinner-border spinner-border-sm custom-spinner" style={{ width: "12px", height: "12px", borderWidth: "2px" }} role="status"></span>
              )}
            </span>
          </NavLink>
        )}
        {!cajero && (
          <NavLink
            to="/stock"
            title="Control de stock: conteos, entradas y movimientos (F7)"
            className={({ isActive }) => `tab-link ${isActive ? "tab-active" : ""}`}
          >
            <span className="tab-label">Stock</span>
          </NavLink>
        )}
      </nav>

      {/* PANEL DE CONTENIDO (FUSIÓN CON SOLAPA ACTIVA) */}
      <main className="panel-content">
        {children}
      </main>
    </div>
  );
}

