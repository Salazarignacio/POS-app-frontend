// Selector de modo de la pestaña IA Carga
export default function ModoIA({ modo, setModo }) {
  const opciones = [
    { id: "cargar", texto: "Cargar productos", icono: "fa-file-import" },
    { id: "precios", texto: "Actualizar precios", icono: "fa-tags" },
    { id: "excel", texto: "Lista Excel", icono: "fa-file-excel" },
  ];
  return (
    <div className="modo-ia" role="tablist" aria-label="Qué querés hacer con la lista">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={modo === o.id}
          className={`modo-ia-opcion ${modo === o.id ? "activo" : ""}`}
          onClick={() => setModo(o.id)}
        >
          <i className={`fa-solid ${o.icono}`} aria-hidden="true"></i>
          {o.texto}
        </button>
      ))}
    </div>
  );
}
