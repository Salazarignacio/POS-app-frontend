import { Form, Button, Modal } from "react-bootstrap";
import { useState, useEffect, useRef } from "react";
import { getByCode } from "../api/ProductoService";
import { getAllProv, create as createProv, update as updateProv, destroy as destroyProv } from "../api/ProveedorService";

import { toast } from "react-hot-toast";
import { playScanBeep } from "../reutilizable/sound";
import SelectIva from "../components/SelectIva";

export default function CreatePageForm({ onSave, initialData }) {
  const [proveedores, setProveedores] = useState([]);
  const [formData, setFormData] = useState({
    articulo: initialData?.articulo || "",
    categoria: initialData?.categoria || "",
    precio: initialData?.precio || "",
    stock: initialData?.stock || "",
    codigo: initialData?.codigo || "",
    proveedorId: initialData?.proveedorId || "",
    porPeso: initialData?.porPeso === true,
    iva: initialData?.iva ?? 21,
  });

  useEffect(() => {
    const fetchProv = () => {
      getAllProv()
        .then((data) => setProveedores(data || []))
        .catch((err) => console.error("Error al obtener proveedores:", err));
    };
    fetchProv();
    window.addEventListener('proveedores-updated', fetchProv);
    return () => window.removeEventListener('proveedores-updated', fetchProv);
  }, []);

  const [touched, setTouched] = useState({
    codigo: false,
    articulo: false,
  });
  const [codigoExiste, setCodigoExiste] = useState(false);
  const [isValidating, setIsValidating] = useState(false);

  const [isScanning, setIsScanning] = useState(false);
  const html5QrCodeRef = useRef(null);

  const [showNewProvModal, setShowNewProvModal] = useState(false);
  const [newProvNombre, setNewProvNombre] = useState("");

  const [showEditProvModal, setShowEditProvModal] = useState(false);
  const [editProvNombre, setEditProvNombre] = useState("");

  const handleSaveNewProv = async () => {
    if (!newProvNombre.trim()) {
      toast.error("El nombre del proveedor no puede estar vacío");
      return;
    }
    try {
      const nuevoProv = await createProv({ nombre: newProvNombre.trim() });
      toast.success(`Proveedor "${nuevoProv.nombre}" creado`);
      setProveedores((prev) => [...prev, nuevoProv]);
      setFormData((prev) => ({ ...prev, proveedorId: String(nuevoProv.id) }));
      setNewProvNombre("");
      setShowNewProvModal(false);
    } catch (err) {
      console.error(err);
      toast.error("Error al crear el proveedor");
    }
  };

  const handleEditProv = () => {
    const selectedProv = proveedores.find(p => String(p.id) === String(formData.proveedorId));
    if (selectedProv) {
      setEditProvNombre(selectedProv.nombre);
      setShowEditProvModal(true);
    }
  };

  const handleSaveEditProv = async () => {
    if (!editProvNombre.trim()) {
      toast.error("El nombre del proveedor no puede estar vacío");
      return;
    }
    try {
      const selectedId = Number(formData.proveedorId);
      const res = await updateProv(selectedId, { nombre: editProvNombre.trim() });
      if (!res.ok) {
        throw new Error("No se pudo actualizar el proveedor");
      }
      toast.success("Proveedor actualizado con éxito");
      
      setProveedores((prev) =>
        prev.map((p) =>
          p.id === selectedId ? { ...p, nombre: editProvNombre.trim() } : p
        )
      );
      setShowEditProvModal(false);
    } catch (err) {
      console.error(err);
      toast.error("Error al actualizar el proveedor");
    }
  };

  const handleDeleteProv = async () => {
    const selectedProv = proveedores.find(p => String(p.id) === String(formData.proveedorId));
    if (!selectedProv) return;
    
    if (window.confirm(`¿Estás seguro de que deseas eliminar al proveedor "${selectedProv.nombre}"? Los productos asociados quedarán sin proveedor (null).`)) {
      try {
        const selectedId = Number(formData.proveedorId);
        await destroyProv(selectedId);
        toast.success(`Proveedor "${selectedProv.nombre}" eliminado`);
        
        setProveedores((prev) => prev.filter((p) => p.id !== selectedId));
        setFormData((prev) => ({ ...prev, proveedorId: "" }));
      } catch (err) {
        console.error(err);
        toast.error("Error al eliminar el proveedor");
      }
    }
  };


  const startCameraScan = () => {
    setIsScanning(true);
  };

  const stopCameraScan = async () => {
    if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
      try {
        await html5QrCodeRef.current.stop();
      } catch (err) {
        console.error("Error stopping scanner:", err);
      }
    }
    html5QrCodeRef.current = null;
    setIsScanning(false);
  };

  useEffect(() => {
    if (isScanning) {
      setTimeout(async () => {
        // La librería de la cámara se descarga recién acá (solo tablet y celular la usan)
        const { Html5Qrcode } = await import("html5-qrcode");
        if (!document.getElementById("create-camera-reader")) return; // se cerró el lector mientras se descargaba
        const html5QrCode = new Html5Qrcode("create-camera-reader");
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
          async (decodedText) => {
            const cleanText = decodedText.replace(/-/g, "");
            playScanBeep();
            setFormData(prev => ({ ...prev, codigo: cleanText }));
            toast.success(`Código escaneado: ${cleanText}`);
            stopCameraScan();

            if (cleanText.trim()) {
              setIsValidating(true);
              try {
                const data = await getByCode(cleanText);
                if (data && (Array.isArray(data) ? data.length > 0 : true)) {
                  setCodigoExiste(true);
                } else {
                  setCodigoExiste(false);
                }
              } catch (error) {
                console.error("Error validando código:", error);
              } finally {
                setIsValidating(false);
                setTouched((prev) => ({ ...prev, codigo: true }));
              }
            }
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
      stopCameraScan();
    }

    return () => {
      if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
        html5QrCodeRef.current.stop().catch(err => console.error(err));
      }
    };
  }, [isScanning]);

  const isValid =
    formData.codigo.trim() !== "" && 
    formData.articulo.trim() !== "" && 
    !codigoExiste && 
    !isValidating;

  const handleChange = (e) => {
    const { name, value, type } = e.target;

    if (name === "codigo") {
      setCodigoExiste(false);
      setTouched(prev => ({ ...prev, codigo: false }));
    }

    setFormData((prev) => ({
      ...prev,
      [name]: type === "number" ? (value === "" ? "" : Number(value)) : value,
    }));
  };

  const handleBlurCodigo = async () => {
    if (!formData.codigo.trim()) {
      setTouched((prev) => ({ ...prev, codigo: true }));
      return;
    }
    
    setIsValidating(true);
    try {
      const data = await getByCode(formData.codigo);
      if (data && (Array.isArray(data) ? data.length > 0 : true)) {
        setCodigoExiste(true);
      } else {
        setCodigoExiste(false);
      }
    } catch (error) {
      console.error("Error validando código:", error);
    } finally {
      setIsValidating(false);
      setTouched((prev) => ({ ...prev, codigo: true }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isValid) return;
    
    // Si precio o stock están vacíos, les asignamos 0 por defecto
    const dataToSend = {
      ...formData,
      categoria: formData.categoria.trim() || "",
      precio: formData.precio === "" ? 0 : formData.precio,
      stock: formData.stock === "" ? 0 : formData.stock,
      proveedorId: formData.proveedorId === "" ? null : Number(formData.proveedorId),
      iva: Number(formData.iva),
    };

    onSave(dataToSend);
  };

  return (
    <>
      <Form onSubmit={handleSubmit} className="update-form">
        <div className="form-card-group">
          <Form.Group className="mb-3">
            <Form.Label className="fw-bold">Código</Form.Label>
            <div className="d-flex gap-2">
              <div className="position-relative flex-grow-1">
                <Form.Control
                  type="text"
                  name="codigo"
                  value={formData.codigo}
                  onChange={handleChange}
                  onBlur={handleBlurCodigo}
                  placeholder="Pasá el lector o escribilo"
                  className={`input-soft w-100 ${
                    (touched.codigo && !formData.codigo.trim()) || codigoExiste ? "input-error" : ""
                  }`}
                />
                {isValidating && (
                  <div className="spinner-border spinner-border-sm text-primary position-absolute" 
                       style={{ right: '12px', top: '16px' }} role="status">
                    <span className="visually-hidden">Validando...</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={startCameraScan}
                className="btn-camera-scan-input"
                title="Escanear con cámara"
              >
                <i className="fa-solid fa-camera"></i>
              </button>
            </div>
            {touched.codigo && !formData.codigo.trim() && (
              <div className="error-text">El código es obligatorio</div>
            )}
            {codigoExiste && (
              <div className="error-text">Este código ya existe en la base de datos</div>
            )}
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="fw-bold">Nombre del artículo</Form.Label>
            <Form.Control
              type="text"
              name="articulo"
              value={formData.articulo}
              onChange={handleChange}
              onBlur={() => setTouched((prev) => ({ ...prev, articulo: true }))}
              placeholder="Ej: Coca-Cola 1,5 L"
              className={`input-soft ${
                touched.articulo && !formData.articulo.trim() ? "input-error" : ""
              }`}
            />
            {touched.articulo && !formData.articulo.trim() && (
              <div className="error-text">
                El nombre del artículo es obligatorio
              </div>
            )}
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="fw-bold">Categoría <span className="form-opcional">(opcional)</span></Form.Label>
            <Form.Control
              type="text"
              name="categoria"
              value={formData.categoria}
              onChange={handleChange}
              placeholder="Ej: Bebidas"
              className="input-soft"
            />
          </Form.Group>

          <Form.Group className="mb-0">
            <Form.Label className="fw-bold">Proveedor <span className="form-opcional">(opcional)</span></Form.Label>
            <div className="d-flex gap-2">
              <Form.Select
                name="proveedorId"
                value={formData.proveedorId}
                onChange={handleChange}
                className="input-soft flex-grow-1"
              >
                <option value="">Sin proveedor</option>
                {proveedores.map((prov) => (
                  <option key={prov.id} value={prov.id}>
                    {prov.nombre}
                  </option>
                ))}
              </Form.Select>
              {formData.proveedorId && (
                <>
                  <button
                    type="button"
                    className="btn-camera-scan-input text-warning"
                    onClick={handleEditProv}
                    title="Editar proveedor seleccionado"
                    style={{ padding: "0 12px", width: "46px", height: "46px", borderRadius: "12px", border: "1px solid var(--hover-color)" }}
                  >
                    <i className="fa-solid fa-pen"></i>
                  </button>
                  <button
                    type="button"
                    className="btn-camera-scan-input text-danger"
                    onClick={handleDeleteProv}
                    title="Eliminar proveedor seleccionado"
                    style={{ padding: "0 12px", width: "46px", height: "46px", borderRadius: "12px", border: "1px solid var(--hover-color)" }}
                  >
                    <i className="fa-solid fa-trash-can"></i>
                  </button>
                </>
              )}
              <button
                type="button"
                className="btn-camera-scan-input"
                onClick={() => setShowNewProvModal(true)}
                title="Añadir nuevo proveedor"
                style={{ padding: "0 12px", width: "46px", height: "46px", borderRadius: "12px" }}
              >
                <i className="fa-solid fa-plus"></i>
              </button>
            </div>
          </Form.Group>
        </div>

        <div className="form-row-2">
          <Form.Group>
            <Form.Label className="fw-bold">{formData.porPeso ? "Precio por kilo" : "Precio"}</Form.Label>
            <Form.Control
              type="number"
              name="precio"
              inputMode="decimal"
              value={formData.precio}
              onChange={handleChange}
              placeholder="0"
              className="input-pill"
            />
          </Form.Group>

          <Form.Group>
            <Form.Label className="fw-bold">{formData.porPeso ? "Stock (kg)" : "Stock"}</Form.Label>
            <Form.Control
              type="number"
              name="stock"
              inputMode={formData.porPeso ? "decimal" : "numeric"}
              step={formData.porPeso ? "0.001" : "1"}
              value={formData.stock}
              onChange={handleChange}
              placeholder="0"
              className="input-pill"
            />
          </Form.Group>
        </div>

        <Form.Group className="mt-2">
          <Form.Check
            type="switch"
            id="crear-por-peso"
            name="porPeso"
            checked={!!formData.porPeso}
            onChange={(e) => setFormData((prev) => ({ ...prev, porPeso: e.target.checked }))}
            label={
              <span>
                <i className="fa-solid fa-weight-scale me-1"></i>
                <b>Se vende por peso</b>
                <small className="d-block opacity-75">
                  El precio es por kilo y el stock va en kilos. En la caja se carga el peso (0,350 kg) y el importe se calcula solo.
                </small>
              </span>
            }
          />
        </Form.Group>
        <SelectIva id="crear-iva" value={formData.iva} onChange={(e) => setFormData((prev) => ({ ...prev, iva: e.target.value }))} />

        <div className="d-flex justify-content-center">
          <Button
            type="submit"
            className={`mt-3 btn-form-submit ${isValid ? "btn-mas" : "btn-vacio"}`}
            style={{ minWidth: "220px" }}
            disabled={!isValid}
          >
            Crear producto <i className="fa-solid fa-circle-plus ms-2"></i>
          </Button>
        </div>
      </Form>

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
            id="create-camera-reader" 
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

      {/* MODAL PARA AGREGAR NUEVO PROVEEDOR */}
      <Modal show={showNewProvModal} onHide={() => setShowNewProvModal(false)} centered size="sm">
        <Modal.Header closeButton style={{ background: "var(--bg-contenedores)", color: "var(--font-color)", borderBottom: "1px solid var(--hover-color)" }}>
          <Modal.Title style={{ fontSize: "1.1rem" }}>Nuevo proveedor</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ background: "var(--bg-contenedores)", color: "var(--font-color)", padding: "15px" }}>
          <Form.Group>
            <Form.Label className="fw-bold">Nombre del proveedor</Form.Label>
            <Form.Control
              type="text"
              placeholder="Ej: Arcor"
              value={newProvNombre}
              onChange={(e) => setNewProvNombre(e.target.value)}
              className="input-soft"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSaveNewProv();
                }
              }}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer style={{ background: "var(--bg-contenedores)", borderTop: "1px solid var(--hover-color)", padding: "10px" }}>
          <Button variant="secondary" onClick={() => setShowNewProvModal(false)} className="btn-cancel" style={{ height: "35px", fontSize: "0.85rem" }}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSaveNewProv} className="btn-mas" style={{ height: "35px", fontSize: "0.85rem" }}>
            Guardar
          </Button>
        </Modal.Footer>
      </Modal>

      {/* MODAL PARA EDITAR PROVEEDOR EXISTENTE */}
      <Modal show={showEditProvModal} onHide={() => setShowEditProvModal(false)} centered size="sm">
        <Modal.Header closeButton style={{ background: "var(--bg-contenedores)", color: "var(--font-color)", borderBottom: "1px solid var(--hover-color)" }}>
          <Modal.Title style={{ fontSize: "1.1rem" }}>Editar proveedor</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ background: "var(--bg-contenedores)", color: "var(--font-color)", padding: "15px" }}>
          <Form.Group>
            <Form.Label className="fw-bold">Nombre del proveedor</Form.Label>
            <Form.Control
              type="text"
              placeholder="Ej: Arcor"
              value={editProvNombre}
              onChange={(e) => setEditProvNombre(e.target.value)}
              className="input-soft"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSaveEditProv();
                }
              }}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer style={{ background: "var(--bg-contenedores)", borderTop: "1px solid var(--hover-color)", padding: "10px" }}>
          <Button variant="secondary" onClick={() => setShowEditProvModal(false)} className="btn-cancel" style={{ height: "35px", fontSize: "0.85rem" }}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSaveEditProv} className="btn-mas" style={{ height: "35px", fontSize: "0.85rem" }}>
            Guardar
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
