import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import MainPage from "./pages/MainPage.jsx";
import EditComponent from "./components/EditComponent.jsx";
import SmartImport from "./components/SmartImport.jsx";
import DeleteProductoBDC from "./components/DeleteProductBDC.jsx";    
import "./style/Style.css";
import { ProductProviderWrapper } from "./context/ProductContext.jsx";
import { SelectedProviderWrapper } from "./context/SelectedIds.jsx";  
import VentasComponent from "./components/VentasComponent.jsx";       
import HistorialVentas from "./components/HistorialVentas.jsx";
import ControlStock from "./components/ControlStock.jsx";
import CuentasFiado from "./components/CuentasFiado.jsx";
import GlobalAiChat from "./components/GlobalAiChat.jsx";
import PrintTagsProvider from "./components/PrintTagsProvider.jsx";
import { SmartImportProvider } from "./context/SmartImportContext.jsx";
import PaletaSelector from "./components/PaletaSelector.jsx";
import CentroAyuda from "./components/CentroAyuda.jsx";
import PrimerosPasos from "./components/PrimerosPasos.jsx";
import SesionBoton from "./components/SesionBoton.jsx";
import { CajaProvider } from "./context/CajaContext.jsx";
import { useEffect, useState } from "react";
import useNegocio from "./context/useNegocio";
import { NOMBRE_POR_DEFECTO } from "./api/NegocioService";

function App() {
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
      <button className="darkMode" onClick={() => setDark(!dark)}>
        {dark ? "☀️" : "🌙"}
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
