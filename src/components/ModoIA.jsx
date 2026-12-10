// Selector de modo de la pestaña IA Carga
export default function ModoIA({ modo, setModo }) {
  const opciones = [
    { id: "cargar", texto: "Cargar productos", icono: "fa-file-import", ayuda: "Sacale una foto o subí el PDF/Word de una lista: la IA lee los productos y los revisás antes de guardar." },
    { id: "precios", texto: "Actualizar precios", icono: "fa-tags", ayuda: "Subí la lista nueva del proveedor: se comparan los precios y elegís cuáles cambiar." },
    { id: "excel", texto: "Lista Excel", icono: "fa-file-excel", ayuda: "Si el proveedor te manda un Excel con código, nombre y precio: se carga directo, sin IA." },
  ];
  const actual = opciones.find((o) => o.id === modo);
  return (
    <>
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
    {actual && <p className="modo-ia-ayuda">{actual.ayuda}</p>}
    </>
  );
}
