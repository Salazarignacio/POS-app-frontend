import Loading from "../reutilizable/Loading.jsx";
import EditProductoPage from "./EditProductoPage";
import ModalCreate from "../components/ModalCreate.jsx";
import "../style/Style.css";
import ModalUpdatePlural from "../components/ModalUpdatePlural.jsx"
import ModalPrintPlural from "../components/ModalPrintPlural.jsx"; 
import Skeleton from "../reutilizable/Skeleton.jsx";
import { useContext, useEffect, useRef, useState } from "react";
import { SelectedIds } from "../context/SelectedIds.jsx";
import { Modal } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { playScanBeep } from "../reutilizable/sound";


export default function EditPage({
  productos,
  searchCode,
  loading,
  searchTerm,
  handleSelectAll,
  smartCreateData,
  showSmartModal,
  onCloseSmartModal,
  printSingle,
  printMultiple,
  clearSearch,
  searchCriteria,
  onChangeCriteria,
  proveedores
}) {
  const { selectedProducts } = useContext(SelectedIds);
  const isAllSelected = productos.length > 0 && productos.every(p => selectedProducts.some(sel => sel.id == p.id));
  const searchInputRef = useRef(null);

  const [isScanning, setIsScanning] = useState(false);
  const html5QrCodeRef = useRef(null);

  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const startCameraScan = () => {
    setIsScanning(true);
  };

  // Apaga la cámara sin tocar el estado (se puede llamar desde un efecto)
  const apagarLector = async () => {
    if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
      try {
        await html5QrCodeRef.current.stop();
      } catch (err) {
        console.error("Error stopping scanner:", err);
      }
    }
    html5QrCodeRef.current = null;
  };

  const stopCameraScan = async () => {
    await apagarLector();
    setIsScanning(false);
  };

  useEffect(() => {
    if (isScanning) {
      setTimeout(async () => {
        // La librería de la cámara se descarga recién acá (solo tablet y celular la usan)
        const { Html5Qrcode } = await import("html5-qrcode");
        if (!document.getElementById("edit-camera-reader")) return; // se cerró el lector mientras se descargaba
        const html5QrCode = new Html5Qrcode("edit-camera-reader");
        html5QrCodeRef.current = html5QrCode;

        const config = { 
          fps: 15, 
          qrbox: (width) => {
            return { width: Math.min(width * 0.85, 320), height: 160 };
          },
          aspectRatio: 1.0,
          experimentalFeatures: {
            useBarCodeDetectorIfSupported: true
          },
          videoConstraints: {
            facingMode: "environment",
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        };

        html5QrCode.start(
          { facingMode: "environment" },
          config,
          (decodedText) => {
            const cleanText = decodedText.replace(/-/g, "");
            playScanBeep();
            searchCode({ target: { value: cleanText } });
            toast.success(`Código escaneado: ${cleanText}`);
            stopCameraScan();
          },
          () => {
            // Se ignoran los errores de cada cuadro sin código
          }
        ).catch((err) => {
          console.error("Error starting camera reader:", err);
          toast.error("No se pudo iniciar la cámara.");
          setIsScanning(false);
        });
      }, 500);
    } else {
      apagarLector();
    }

    return () => {
      if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
        html5QrCodeRef.current.stop().catch(err => console.error(err));
      }
    };
  }, [isScanning]);

  useEffect(() => {
    // Retrasar ligeramente para asegurar que la navegación de React Router haya finalizado el renderizado
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (searchTerm === "") {
      searchInputRef.current?.focus();
    }
  }, [searchTerm]);

  return (
    <div className="edit-page">
      <div className="searchBar">
        <div className="position-relative flex-grow-1" style={{ minWidth: "200px" }} ref={menuRef}>
          {searchCriteria === "proveedor" ? (
            <select
              value={searchTerm}
              onChange={searchCode}
              className="search-input w-100"
              style={{ 
                paddingRight: "75px",
                height: "44px",
                borderRadius: "8px",
                border: "1px solid var(--white-black)",
                background: "var(--bg-contenedores)",
                color: "var(--font-color)",
                outline: "none"
              }}
            >
              <option value="">Seleccionar Proveedor...</option>
              {proveedores && proveedores.map((prov) => (
                <option key={prov.id} value={prov.id}>
                  {prov.nombre}
                </option>
              ))}
            </select>
          ) : (
            <input
              ref={searchInputRef}
              value={searchTerm}
              onChange={searchCode}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                }
              }}
              className="search-input w-100"
              placeholder={
                searchCriteria === "articulo"
                  ? "Buscar por Nombre..."
                  : searchCriteria === "categoria"
                  ? "Buscar por Categoría..."
                  : searchCriteria === "codigo"
                  ? "Buscar por código…"
                  : "Buscar por código, nombre o categoría…"
              }
              style={{ paddingRight: "75px" }}
            />
          )}
          <button
            type="button"
            onClick={() => setShowMenu(!showMenu)}
            className="position-absolute filter-modal-btn"
            style={{
              right: "12px",
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: "1.25rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "4px",
              zIndex: 5
            }}
            title="Seleccionar criterio de búsqueda"
          >
            <i className="fa-solid fa-sliders"></i>
          </button>
          <button
            type="button"
            onClick={startCameraScan}
            className="position-absolute camera-scan-btn"
            style={{
              right: "42px",
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              color: "var(--acento-texto)",
              cursor: (searchCriteria !== "codigo" && searchCriteria !== "todos") ? "not-allowed" : "pointer",
              opacity: (searchCriteria !== "codigo" && searchCriteria !== "todos") ? 0.45 : 1,
              fontSize: "1.25rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "4px",
              zIndex: 5,
              transition: "opacity 0.2s ease"
            }}
            title="Escanear con cámara"
            disabled={searchCriteria !== "codigo" && searchCriteria !== "todos"}
          >
            <i className="fa-solid fa-camera"></i>
          </button>

          {/* Windows-like Context Menu */}
          {showMenu && (
            <div 
              className="win-context-menu"
              style={{
                position: "absolute",
                right: "12px",
                top: "calc(100% + 5px)",
                width: "180px",
                borderRadius: "6px",
                padding: "4px 0",
                zIndex: 99999,
                display: "flex",
                flexDirection: "column"
              }}
            >
              <div style={{ padding: "6px 12px", fontSize: "0.75rem", fontWeight: "bold", opacity: 0.6, borderBottom: "1px solid var(--white-black)", marginBottom: "4px", textAlign: "left" }}>
                CRITERIO DE BÚSQUEDA
              </div>
              <label 
                className={`win-menu-item ${searchCriteria === "todos" ? "active" : ""}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 12px",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                  margin: "0",
                  transition: "background 0.15s"
                }}
              >
                <input 
                  type="radio" 
                  name="searchCriteria" 
                  value="todos" 
                  checked={searchCriteria === "todos"} 
                  onChange={() => {
                    onChangeCriteria("todos");
                    setShowMenu(false);
                  }}
                  style={{ display: "none" }}
                />
                <span className="menu-check-icon" style={{ width: "16px", display: "inline-flex", justifyContent: "center" }}>
                  {searchCriteria === "todos" && <i className="fa-solid fa-check" style={{ color: 'var(--acento-texto)' }}></i>}
                </span>
                <span>Todos</span>
              </label>
              <label 
                className={`win-menu-item ${searchCriteria === "codigo" ? "active" : ""}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 12px",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                  margin: "0",
                  transition: "background 0.15s"
                }}
              >
                <input 
                  type="radio" 
                  name="searchCriteria" 
                  value="codigo" 
                  checked={searchCriteria === "codigo"} 
                  onChange={() => {
                    onChangeCriteria("codigo");
                    setShowMenu(false);
                  }}
                  style={{ display: "none" }}
                />
                <span className="menu-check-icon" style={{ width: "16px", display: "inline-flex", justifyContent: "center" }}>
                  {searchCriteria === "codigo" && <i className="fa-solid fa-check" style={{ color: 'var(--acento-texto)' }}></i>}
                </span>
                <span>Código</span>
              </label>
              <label 
                className={`win-menu-item ${searchCriteria === "articulo" ? "active" : ""}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 12px",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                  margin: "0",
                  transition: "background 0.15s"
                }}
              >
                <input 
                  type="radio" 
                  name="searchCriteria" 
                  value="articulo" 
                  checked={searchCriteria === "articulo"} 
                  onChange={() => {
                    onChangeCriteria("articulo");
                    setShowMenu(false);
                  }}
                  style={{ display: "none" }}
                />
                <span className="menu-check-icon" style={{ width: "16px", display: "inline-flex", justifyContent: "center" }}>
                  {searchCriteria === "articulo" && <i className="fa-solid fa-check" style={{ color: 'var(--acento-texto)' }}></i>}
                </span>
                <span>Nombre</span>
              </label>
              <label 
                className={`win-menu-item ${searchCriteria === "categoria" ? "active" : ""}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 12px",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                  margin: "0",
                  transition: "background 0.15s"
                }}
              >
                <input 
                  type="radio" 
                  name="searchCriteria" 
                  value="categoria" 
                  checked={searchCriteria === "categoria"} 
                  onChange={() => {
                    onChangeCriteria("categoria");
                    setShowMenu(false);
                  }}
                  style={{ display: "none" }}
                />
                <span className="menu-check-icon" style={{ width: "16px", display: "inline-flex", justifyContent: "center" }}>
                  {searchCriteria === "categoria" && <i className="fa-solid fa-check" style={{ color: 'var(--acento-texto)' }}></i>}
                </span>
                <span>Categoría</span>
              </label>
              <label 
                className={`win-menu-item ${searchCriteria === "proveedor" ? "active" : ""}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 12px",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                  margin: "0",
                  transition: "background 0.15s"
                }}
              >
                <input 
                  type="radio" 
                  name="searchCriteria" 
                  value="proveedor" 
                  checked={searchCriteria === "proveedor"} 
                  onChange={() => {
                    onChangeCriteria("proveedor");
                    setShowMenu(false);
                  }}
                  style={{ display: "none" }}
                />
                <span className="menu-check-icon" style={{ width: "16px", display: "inline-flex", justifyContent: "center" }}>
                  {searchCriteria === "proveedor" && <i className="fa-solid fa-check" style={{ color: 'var(--acento-texto)' }}></i>}
                </span>
                <span>Proveedor</span>
              </label>
            </div>
          )}
        </div>

        <ModalCreate />
        <ModalCreate
          externalShow={showSmartModal}
          externalOnHide={onCloseSmartModal}
          initialData={smartCreateData}
        />
       <ModalUpdatePlural clearSearch={clearSearch}></ModalUpdatePlural>
        <ModalPrintPlural printMultiple={() => {
          printMultiple(selectedProducts);
        }}></ModalPrintPlural>
      </div>

      <div className="scroll ">
        <div className="productos-header">
          <span className="header-item">
            {searchTerm && productos.length > 0 && (
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={(e) => handleSelectAll(e.target.checked)}
              />
            )}
          </span> {/* Placeholder para el checkbox */}
          <span className="header-item">Código</span>
          <span className="header-item">Nombre</span>
          <span className="header-item categoria">Categoría</span>
          <span className="header-item proveedor">Proveedor</span>
          <span className="header-item">Precio</span>
          <span className="header-item stock">Stock</span>
          <span className="header-item">Acciones</span>
        </div>
        {/* 1. Renderizar siempre los productos seleccionados al principio */}
        {productos
          .filter((p) => selectedProducts.some((sel) => sel.id == p.id))
          .map((element) => (
            <div key={element.id}>
              <EditProductoPage 
                props={element} 
                onPrint={() => printSingle(element)}
                clearSearch={clearSearch}
              />
            </div>
          ))}

        {/* 2. Renderizar los no seleccionados o el cargando */}
        {loading ? (
          <Skeleton count={5} />
        ) : productos.length < 1 ? (
          <div className="no-products">
            <div className="text-center py-5">
              <i className="fa-solid fa-magnifying-glass fa-3x mb-3 opacity-25"></i>
              <h3 className="fw-bold opacity-50">Producto no existente</h3>
              <p className="small opacity-40">Prueba con otro código o crea uno nuevo</p>
            </div>
          </div>
        ) : (
          productos
            .filter((p) => !selectedProducts.some((sel) => sel.id == p.id))
            .map((element) => (
              <div key={element.id}>
                <EditProductoPage 
                  props={element} 
                  onPrint={() => printSingle(element)}
                  clearSearch={clearSearch}
                />
              </div>
            ))
        )}
      </div>

      {/* MODAL DE ESCANEO POR CÁMARA */}
      <Modal show={isScanning} onHide={stopCameraScan} centered size="md">
        <Modal.Header closeButton style={{ background: "var(--bg-contenedores)", color: "var(--font-color)", borderBottom: "1px solid var(--hover-color)" }}>
          <Modal.Title className="d-flex align-items-center gap-2">
            <i className="fa-solid fa-camera" style={{ color: "var(--acento-texto)" }}></i>
            <span>Escaneo de Código de Barras</span>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ background: "var(--bg-contenedores)", color: "var(--font-color)", padding: "20px", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <p className="small text-center opacity-75 mb-3">
            Apunta la cámara trasera de tu dispositivo hacia el código de barras.
          </p>
          <div 
            id="edit-camera-reader" 
            style={{ 
              width: "100%", 
              maxWidth: "380px", 
              borderRadius: "12px", 
              overflow: "hidden",
              border: "2px solid var(--btn-ppal)" 
            }}
          ></div>
        </Modal.Body>
        <Modal.Footer style={{ background: "var(--bg-contenedores)", borderTop: "1px solid var(--hover-color)" }}>
          <button className="btn-cancel" onClick={stopCameraScan} style={{ height: "40px", width: "120px" }}>
            Cancelar
          </button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
