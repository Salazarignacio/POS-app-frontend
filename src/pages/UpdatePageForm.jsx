import { Form, Button, Modal } from "react-bootstrap";
import { useState, useEffect, useRef } from "react";
import { getByCode } from "../api/ProductoService";
import { getAllProv, create as createProv, update as updateProv, destroy as destroyProv } from "../api/ProveedorService";

import { toast } from "react-hot-toast";
import SelectIva from "../components/SelectIva";
import { playScanBeep } from "../reutilizable/sound";

export default function UpdatePageForm({ updateFn, producto, isMultiple }) {
  const [proveedores, setProveedores] = useState([]);
  const [modoPrecio, setModoPrecio] = useState("precio");
  const [formData, setFormData] = useState({
    articulo: "",
    categoria: "",
    precio: "",
    porcentaje: "",
    stock: "",
    codigo: "",
    proveedorId: "",
    porPeso: false,
    iva: "",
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
        if (!document.getElementById("update-camera-reader")) return; // se cerró el lector mientras se descargaba
        const html5QrCode = new Html5Qrcode("update-camera-reader");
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

            if (producto && cleanText.trim() === producto.codigo) {
              setCodigoExiste(false);
              setTouched((prev) => ({ ...prev, codigo: true }));
              return;
            }

            if (!isMultiple && cleanText.trim()) {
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

  const isValid = isMultiple
    ? Object.entries(formData).some(
        ([key, value]) => key !== "codigo" && value !== "",
      )
    : formData.codigo.trim() !== "" && 
      formData.articulo.trim() !== "" && 
      !codigoExiste && 
      !isValidating;

  useEffect(() => {
    if (producto) {
      setFormData({
        articulo: producto.articulo || "",
        categoria: producto.categoria || "",
        precio: producto.precio || "",
        porcentaje: "",
        stock: producto.stock ?? "",
        codigo: producto.codigo || "",
        proveedorId: producto.proveedorId || "",
        porPeso: producto.porPeso === true,
        iva: producto.iva ?? 21,
      });
      setCodigoExiste(false);
      setTouched({ codigo: false, articulo: false });
    }
  }, [producto]);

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
    if (producto && formData.codigo.trim() === producto.codigo) {
      setCodigoExiste(false);
      setTouched((prev) => ({ ...prev, codigo: true }));
      return;
    }

    if (!isMultiple && formData.codigo.trim()) {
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
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isValid) return;

    let dataToSend;
    
    if (isMultiple) {
      // Para actualización múltiple, solo enviamos lo que el usuario escribió
      dataToSend = Object.fromEntries(
        Object.entries(formData).filter(([_, v]) => v !== "" && v !== null)
      );
      if (dataToSend.proveedorId !== undefined) {
        dataToSend.proveedorId = dataToSend.proveedorId === "" ? null : Number(dataToSend.proveedorId);
      }
      // En la edición múltiple no se cambia si se vende por peso (el servidor lo deja como estaba)
      delete dataToSend.porPeso;
      if (dataToSend.iva !== undefined) dataToSend.iva = Number(dataToSend.iva);
    } else {
      // Para un solo producto, aseguramos que codigo y articulo estén, 
      // y aplicamos los defaults de 0 a los campos numéricos vacíos
      dataToSend = {
        ...formData,
        categoria: formData.categoria.trim() || "",
        precio: formData.precio === "" ? 0 : formData.precio,
        stock: formData.stock === "" ? 0 : formData.stock,
        proveedorId: formData.proveedorId === "" ? null : Number(formData.proveedorId),
        iva: formData.iva === "" ? undefined : Number(formData.iva),
      };
      delete dataToSend.porcentaje;
    }

    if (modoPrecio === "precio") {
      delete dataToSend.porcentaje;
    } else if (modoPrecio === "porcentaje") {
      delete dataToSend.precio;
    }

    updateFn(dataToSend);
  };
  return (
    <div>
      {isMultiple && (
        <div className="alert-info-custom mb-4">
          <i className="fa-solid fa-circle-info"></i>
          <span>Los campos vacíos <strong>no se modificarán</strong> en los productos seleccionados.</span>
        </div>
      )}
      <Form onSubmit={handleSubmit} className="update-form">
        <div className="form-card-group">
          {!isMultiple && (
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
                    placeholder="Código único"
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
                <div className="error-text">Este código ya pertenece a otro producto</div>
              )}
            </Form.Group>
          )}

          <Form.Group className="mb-3">
            <Form.Label className="fw-bold">
              {isMultiple ? "Nuevo nombre (opcional)" : "Nombre del artículo"}
            </Form.Label>
            <Form.Control
              type="text"
              name="articulo"
              value={formData.articulo}
              onChange={handleChange}
              onBlur={() => setTouched((prev) => ({ ...prev, articulo: true }))}
              placeholder={isMultiple ? "Dejar vacío para mantener original" : "Nombre descriptivo"}
              className={`input-soft ${
                !isMultiple && touched.articulo && !formData.articulo.trim() ? "input-error" : ""
              }`}
            />
            {!isMultiple && touched.articulo && !formData.articulo.trim() && (
              <div className="error-text">
                El nombre del artículo es obligatorio
              </div>
            )}
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="fw-bold">
              {isMultiple ? "Nueva categoría" : "Categoría"} <span className="form-opcional">(opcional)</span>
            </Form.Label>
            <Form.Control
              type="text"
              name="categoria"
              value={formData.categoria}
              onChange={handleChange}
              placeholder={isMultiple ? "Mantener original" : "Ej: Bebidas"}
              className="input-soft"
            />
          </Form.Group>

          <Form.Group className="mb-0">
            <Form.Label className="fw-bold">
              {isMultiple ? "Nuevo proveedor" : "Proveedor"} <span className="form-opcional">(opcional)</span>
            </Form.Label>
            <div className="d-flex gap-2">
              <Form.Select
                name="proveedorId"
                value={formData.proveedorId}
                onChange={handleChange}
                className="input-soft flex-grow-1"
              >
                <option value="">{isMultiple ? "Mantener original" : "Sin proveedor"}</option>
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
            <Form.Label className="fw-bold">Precio / Aumento</Form.Label>
            <div className="price-options mb-2">
              <Form.Check
                type="radio"
                label={formData.porPeso && !isMultiple ? "Precio $ por kilo" : "Precio $"}
                name="modoPrecio"
                id="radio-precio"
                checked={modoPrecio === "precio"}
                onChange={() => {
                  setModoPrecio("precio");
                  setFormData((prev) => ({ ...prev, porcentaje: "" }));
                }}
              />

              <Form.Check
                type="radio"
                label="Aumento %"
                name="modoPrecio"
                id="radio-porcentaje"
                checked={modoPrecio === "porcentaje"}
                onChange={() => {
                  setModoPrecio("porcentaje");
                  setFormData((prev) => ({ ...prev, precio: "" }));
                }}
              />
            </div>

            <Form.Control
              type="number"
              name={modoPrecio === "precio" ? "precio" : "porcentaje"}
              inputMode="decimal"
              placeholder={
                modoPrecio === "precio" ? "Valor fijo" : "% sobre actual"
              }
              value={
                modoPrecio === "precio" ? formData.precio : formData.porcentaje
              }
              onChange={handleChange}
              className="input-pill"
            />
            {isMultiple && modoPrecio === "porcentaje" && formData.porcentaje && (
              <div className="text-primary x-small mt-1" style={{ fontSize: '0.75rem' }}>
                <i className="fa-solid fa-wand-magic-sparkles me-1"></i>
                Se aplicará un {formData.porcentaje}% a cada producto.
              </div>
            )}
          </Form.Group>

          <Form.Group>
            <Form.Label className="fw-bold">
              {isMultiple ? "Nuevo Stock" : formData.porPeso ? "Stock (kg)" : "Stock"}
            </Form.Label>
            <Form.Control
              type="number"
              name="stock"
              inputMode={formData.porPeso ? "decimal" : "numeric"}
              step={formData.porPeso ? "0.001" : "1"}
              value={formData.stock}
              onChange={handleChange}
              placeholder={isMultiple ? "Opcional" : "0"}
              className="input-pill"
            />
          </Form.Group>
        </div>
        {!isMultiple && (
          <>
        <Form.Group className="mt-2">
          <Form.Check
            type="switch"
            id="editar-por-peso"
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
          </>
        )}
        <SelectIva
          id="editar-iva"
          value={formData.iva}
          conCambio={isMultiple}
          onChange={(e) => setFormData((prev) => ({ ...prev, iva: e.target.value }))}
        />

        <div className="d-flex justify-content-center">
          <Button
            type="submit"
            className={`mt-3 btn-form-submit ${isValid ? "btn-mas" : "btn-vacio"}`}
            style={{ minWidth: "260px" }}
            disabled={!isValid}
          >
            {isMultiple ? (
              <>
                Guardar en los seleccionados <i className="fa-solid fa-floppy-disk ms-2"></i>
              </>
            ) : (
              <>
                Guardar cambios <i className="fa-solid fa-floppy-disk ms-2"></i>
              </>
            )}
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
            id="update-camera-reader" 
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
    </div>
  );
}
