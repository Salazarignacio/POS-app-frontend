import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import MainPage from "./pages/MainPage.jsx";
import "./style/Style.css";
import { ProductProviderWrapper } from "./context/ProductContext.jsx";
import { SelectedProviderWrapper } from "./context/SelectedIds.jsx";  
import VentasComponent from "./components/VentasComponent.jsx";       
import GlobalAiChat from "./components/GlobalAiChat.jsx";
import PrintTagsProvider from "./components/PrintTagsProvider.jsx";
import { SmartImportProvider } from "./context/SmartImportContext.jsx";
import PaletaSelector from "./components/PaletaSelector.jsx";
import CentroAyuda from "./components/CentroAyuda.jsx";
import PrimerosPasos from "./components/PrimerosPasos.jsx";
import SesionBoton from "./components/SesionBoton.jsx";
import { CajaProvider } from "./context/CajaContext.jsx";
import { Suspense, lazy, useEffect, useState } from "react";
import useNegocio from "./context/useNegocio";
import { NOMBRE_POR_DEFECTO } from "./api/NegocioService";

// Ventas (la pantalla de inicio) viene en la carga inicial. Las demás pestañas se bajan aparte: así la app
// abre antes, y apenas queda libre las precarga en segundo plano para que cambiar de pestaña siga siendo inmediato.
const PESTANAS = {
  edicion: () => import("./components/EditComponent.jsx"),
  importar: () => import("./components/SmartImport.jsx"),
  borrar: () => import("./components/DeleteProductBDC.jsx"),
  historial: () => import("./components/HistorialVentas.jsx"),
  fiado: () => import("./components/CuentasFiado.jsx"),
  stock: () => import("./components/ControlStock.jsx"),
};
const EditComponent = lazy(PESTANAS.edicion);
const SmartImport = lazy(PESTANAS.importar);
const DeleteProductoBDC = lazy(PESTANAS.borrar);
const HistorialVentas = lazy(PESTANAS.historial);
const CuentasFiado = lazy(PESTANAS.fiado);
const ControlStock = lazy(PESTANAS.stock);

function precargarPestanas() {
  const precargar = () => Object.values(PESTANAS).forEach((cargar) => cargar().catch(() => {}));
  if ("requestIdleCallback" in window) window.requestIdleCallback(precargar, { timeout: 3000 });
  else setTimeout(precargar, 1500);
}

// Mientras se baja una pestaña (solo si se entra antes de la precarga): un indicador discreto
const CargandoPestana = () => (
  <div className="pestana-cargando" role="status" aria-label="Cargando">
    <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
  </div>
);

function App() {
  useEffect(precargarPestanas, []);

  const [dark, setDark] = useState(() => {
    return localStorage.getItem("dark") === "true";
  });

  useEffect(() => {
    if (dark) {
      document.body.classList.add("dark");
    } else {
      document.body.classList.remove("dark");
    }
    localStorage.setItem("dark", dark);
  }, [dark]);

  // La pestaña del navegador muestra el nombre del negocio, si ya se cargó
  const { nombre } = useNegocio();
  useEffect(() => {
    document.title = nombre === NOMBRE_POR_DEFECTO ? "Sistema POS para comercios" : `${nombre} · Caja`;
  }, [nombre]);
  return (
    <>
      {/* Fondo común de los cuatro botones de la esquina (solo se ve en escritorio) */}
      <div className="barra-esquina" aria-hidden="true"></div>
      <button
        className="darkMode"
        onClick={() => setDark(!dark)}
        title={dark ? "Pasar a modo claro" : "Pasar a modo oscuro"}
        aria-label={dark ? "Pasar a modo claro" : "Pasar a modo oscuro"}
      >
        <i className={`fa-solid ${dark ? "fa-sun" : "fa-moon"}`} aria-hidden="true"></i>
      </button>
      <PaletaSelector />
      <SesionBoton />
      <div className="app">
        <ProductProviderWrapper>
          <SelectedProviderWrapper>
            <PrintTagsProvider>
              <SmartImportProvider>
                <BrowserRouter>
                  <CajaProvider>
                  <MainPage>
                    <Suspense fallback={<CargandoPestana />}>
                    <Routes>
                      <Route path="/edicion" element={<EditComponent />} />
                      <Route path="/import" element={<SmartImport />} />
                      <Route path="/destroy" element={<DeleteProductoBDC />} />
                      <Route path="/" element={<VentasComponent />} />

                      <Route path="/historial" element={<HistorialVentas />} />
                      <Route path="/fiado" element={<CuentasFiado />} />
                      <Route path="/stock" element={<ControlStock />} />
                      {/* Rutas viejas o mal escritas (por ejemplo la del Balance, que ya no existe) vuelven a Ventas */}
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                    </Suspense>
                    <GlobalAiChat />
                    <CentroAyuda />
                    <PrimerosPasos />
                  </MainPage>
                  </CajaProvider>
                </BrowserRouter>
              </SmartImportProvider>
            </PrintTagsProvider>
          </SelectedProviderWrapper>
        </ProductProviderWrapper>
      </div>
    </>
  );
}

export default App;
