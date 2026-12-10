import ModalCreate from "../components/ModalCreate";
import { useState, useEffect } from "react";
import { useRef } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-hot-toast";
import { playScanBeep } from "./sound";
import useSesion from "../context/useSesion";
import { puede } from "../api/http";

const TEXTO_BUSCADOR = "Buscá por nombre o código, o pasá el lector";

export default function SearchIndex({ searchPosible, searchCode, posibles, inputRef, onAjustarUltimo, onFiar, puedeFiar, onNoEncontrado, onSinCargar }) {
  const sesion = useSesion();
  const [code, setCode] = useState("");
  const [open, setOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [placeholder, setPlaceholder] = useState(TEXTO_BUSCADOR);
  const itemsRef = useRef([]);
  const containerRef = useRef(null);
  
  const [isScanning, setIsScanning] = useState(false);
  const html5QrCodeRef = useRef(null);

  const startCameraScan = () => {
    setIsScanning(true);
  };

  // 🔎 BUSQUEDA FINAL (cuando se presiona ENTER o se selecciona)
  const handleSearch = async (value) => {
    if (!value.trim()) return;

    // "3*779123" agrega 3 unidades de ese código; "0,350*queso" agrega 0,350 kg de un producto por peso
    let cantidad = null;
    let codigo = value.trim();
    const multiplicador = codigo.match(/^(\d{1,3}(?:[.,]\d{1,3})?)\s*\*\s*(.+)$/);
    if (multiplicador) {
      const n = Number(multiplicador[1].replace(",", "."));
      cantidad = n > 0 ? n : null;
      codigo = multiplicador[2].trim();
    }

    setOpen(false);
    setCode("");
    const found = await searchCode(codigo, cantidad); // agrega producto real

    // Si se puede vender fuera del catálogo, se abre el cartel para cargarlo a mano
    if (!found && !onNoEncontrado?.(codigo, cantidad)) {
      setPlaceholder("⚠️ Producto no encontrado");
      setTimeout(() => {
        setPlaceholder(TEXTO_BUSCADOR);
      }, 2000);
    }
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
        if (!document.getElementById("camera-reader")) return; // se cerró el lector mientras se descargaba
        const html5QrCode = new Html5Qrcode("camera-reader");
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
            handleSearch(cleanText);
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

  // Volver al buscador cuando llegan resultados, pero sin robarle el foco a otro campo
  // (por ejemplo, si se está escribiendo una cantidad en el carrito)
  useEffect(() => {
    const activo = document.activeElement;
    const libre = !activo || activo === document.body || containerRef.current?.contains(activo);
    if (!isScanning && libre) {
      inputRef.current?.focus();
    }
  }, [posibles]);

  // Con resultados nuevos no queda ninguno marcado. Se ajusta durante el render
  // (y no en un efecto) para no hacer un render extra.
  const [posiblesPrevios, setPosiblesPrevios] = useState(posibles);
  if (posibles !== posiblesPrevios) {
    setPosiblesPrevios(posibles);
    setSelectedIndex(-1);
  }

  // Cerrar al hacer click afuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ⌨️ ENTER del lector o teclado
  const handleKeyDown = async (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();

      if (!open) {
        setOpen(true);
        return;
      }

      setSelectedIndex((prev) => (prev < posibles.length - 1 ? prev + 1 : 0));
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();

      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : posibles.length - 1));
    }

    if (e.key === "Enter") {
      e.preventDefault();

      if (open && selectedIndex >= 0) {
        handleSelect(posibles[selectedIndex]);
      } else {
        handleSearch(code);
      }
    }

    if (e.key === "Escape") {
      // Primero cierra el desplegable; con el desplegable cerrado, borra lo escrito
      if (open) setOpen(false);
      else setCode("");
    }

    // Con el buscador vacío, + y - cambian la cantidad del último producto agregado
    if ((e.key === "+" || e.key === "-") && !code && onAjustarUltimo) {
      e.preventDefault();
      onAjustarUltimo(e.key === "+" ? 1 : -1);
    }
  };

  // ✍️ solo guardar texto (NO buscar acá)
  const handleChange = (value) => {
    setCode(value);

    if (!value.trim()) {
      setOpen(false);
    }
  };

  // 🧠 DEBOUNCE PRO (dropdown humano)
  useEffect(() => {
    // Vacío no se busca (quien vacía el campo ya cierra la lista)
    if (!code.trim()) return;

    const timer = setTimeout(async () => {
      if (/^\d{1,3}(?:[.,]\d{1,3})?\s*\*/.test(code.trim())) return; // "3*..." es una cantidad, no se busca
      await searchPosible(code); // busca en BD remoto

      // Solo abrir si el texto no cambió mientras se buscaba (si se apretó Enter,
      // el producto ya se agregó y el campo quedó vacío)
      if (code.trim() && inputRef.current?.value === code) {
        setOpen(true);
      }
    }, 300); // tiempo clave (250-350 ideal)

    return () => clearTimeout(timer);
  }, [code]);

  // 🖱️ click en dropdown
  const handleSelect = (producto) => {
    handleSearch(producto.codigo);
  };

  useEffect(() => {
    if (selectedIndex >= 0) {
      itemsRef.current[selectedIndex]?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [selectedIndex]);

  return (
    <div className="searcher-container" ref={containerRef}>
      <div className="container-one position-relative">
        <input
          ref={inputRef}
          value={code}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="search-input"
          style={{ paddingRight: "45px" }}
        />
        <button
          type="button"
          onClick={startCameraScan}
          className="position-absolute camera-scan-btn"
          style={{
            right: "12px",
            top: "50%",
            transform: "translateY(-50%)",
            background: "none",
            border: "none",
            color: "var(--acento-texto)",
            cursor: "pointer",
            fontSize: "1.25rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "4px",
            zIndex: 5
          }}
          title="Escanear con cámara"
        >
          <i className="fa-solid fa-camera"></i>
        </button>
        {open && posibles.length > 0 && (
          <div className="buscador">
            {posibles.map((a, i) => (
              <div
                key={i}
                ref={(el) => (itemsRef.current[i] = el)}
                className={`buscador-item ${
                  i === selectedIndex ? "active" : ""
                }`}
                onClick={() => handleSelect(a)}
              >
                <div className="d-flex justify-content-between">
                  <span>{a.articulo}</span>
                  <small className="opacity-50">#{a.codigo}</small>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Crear un producto: en la demo se muestra; con sesión, solo a quien puede editar productos */}
      {(!sesion || puede(sesion, "PRODUCTO_EDITAR")) && (
        <div className="create-product-btn-wrapper">
          <ModalCreate />
        </div>
      )}

      {onSinCargar && (
        <button
          type="button"
          className="btn-fiar-caja"
          onClick={onSinCargar}
          tabIndex={-1}
          title="Vender algo que no está cargado: se escribe el nombre y el precio"
        >
          <i className="fa-solid fa-tag" aria-hidden="true"></i>
          Sin cargar
        </button>
      )}

      {onFiar && (
        <button
          type="button"
          className="btn-fiar-caja"
          onClick={onFiar}
          disabled={!puedeFiar}
          tabIndex={-1}
          title={puedeFiar ? "Anotar la venta en la cuenta de un cliente (F8)" : "Cargá productos para poder fiar"}
        >
          <i className="fa-solid fa-book-open" aria-hidden="true"></i>
          Fiar
          <kbd>F8</kbd>
        </button>
      )}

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
            id="camera-reader" 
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
