import { useEffect, useRef, useState } from "react";
import "../style/Paletas.css";

// Las muestras son: principal en claro, fondo en oscuro, principal en oscuro.
// Los valores reales de cada paleta están en style/Paletas.css.
const PALETAS = [
  { id: "actual", nombre: "Ámbar", muestras: ["#f59e0b", "#1e293b", "#f59e0b"] },
  { id: "tostado", nombre: "Naranja tostado", muestras: ["#c2410c", "#292524", "#fb923c"] },
  { id: "esmeralda", nombre: "Verde caja", muestras: ["#047857", "#15211d", "#34d399"] },
  { id: "tinta", nombre: "Azul tinta", muestras: ["#1d4ed8", "#141c30", "#7aa2ff"] },
  { id: "ciruela", nombre: "Ciruela", muestras: ["#8a2c63", "#22151e", "#e48ac0"] },
];

const CLAVE = "paleta";

function paletaGuardada() {
  try {
    const id = localStorage.getItem(CLAVE);
    return PALETAS.some((p) => p.id === id) ? id : "actual";
  } catch {
    return "actual";
  }
}

export default function PaletaSelector() {
  const [paleta, setPaleta] = useState(paletaGuardada);
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.paleta = paleta;
    try {
      localStorage.setItem(CLAVE, paleta);
    } catch {
      /* sin localStorage: la paleta dura hasta recargar */
    }
  }, [paleta]);

  // Cerrar con click afuera o con Escape
  useEffect(() => {
    if (!abierto) return;
    const alClickear = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setAbierto(false);
    };
    const alTeclear = (e) => {
      if (e.key === "Escape") setAbierto(false);
    };
    document.addEventListener("mousedown", alClickear);
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("mousedown", alClickear);
      document.removeEventListener("keydown", alTeclear);
    };
  }, [abierto]);

  return (
    <div className="paleta-selector" ref={ref}>
      <button
        type="button"
        className="paleta-btn"
        title="Cambiar colores"
        aria-label="Cambiar colores"
        aria-haspopup="true"
        aria-expanded={abierto}
        onClick={() => setAbierto((a) => !a)}
      >
        <i className="fa-solid fa-palette"></i>
      </button>

      {abierto && (
        <div className="paleta-menu" role="radiogroup" aria-label="Paleta de colores">
          <span className="paleta-menu-titulo">Colores</span>
          {PALETAS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={paleta === p.id}
              className="paleta-opcion"
              onClick={() => {
                setPaleta(p.id);
                setAbierto(false);
              }}
            >
              <span className="paleta-muestras" aria-hidden="true">
                {p.muestras.map((c, i) => (
                  <i key={i} style={{ background: c }}></i>
                ))}
              </span>
              {p.nombre}
              {paleta === p.id && <i className="fa-solid fa-check" aria-hidden="true"></i>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
