import { useEffect, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import useSesion from "../context/useSesion";
import { seccionesPara } from "../ayuda/manual";
import { buscarSecciones } from "../ayuda/buscar";
import { EVENTO_ABRIR_AYUDA, irA } from "../ayuda/destino";
import TextoAyuda from "../ayuda/TextoAyuda";
import usePrimerosPasos from "../ayuda/usePrimerosPasos";
import { ListaPasos } from "./PrimerosPasos";
import "../style/ActualizarPrecios.css";
import "../style/Ayuda.css";

// Centro de ayuda (tecla ? o el botón de ayuda): cómo se usa la app, primeros pasos y atajos de teclado.

const GRUPOS = [
  {
    titulo: "Pestañas",
    atajos: [
      [["F1"], "Ventas (caja)"],
      [["F2"], "Edición"],
      [["F3"], "Historial"],
      [["F4"], "Fiado"],
      [["F5"], "IA Carga"],
      [["F6"], "Control de stock"],
      [["F7"], "Abrir o cerrar el chat de IA"],
      [["?"], "Abrir la ayuda"],
    ],
  },
  {
    titulo: "Caja",
    atajos: [
      [["Enter"], "Agregar el código escrito o escaneado"],
      [["↑", "↓"], "Elegir entre las sugerencias"],
      [["3*", "código"], "Agregar 3 unidades de una vez"],
      [["+", "-"], "Con el buscador vacío: cantidad del último producto"],
      [["Esc"], "Cerrar sugerencias / borrar lo escrito"],
      [["F9"], "Cobrar e imprimir (también Ctrl+P)"],
      [["F8"], "Fiar: anotar la venta a un cliente"],
      [["F10"], "Cancelar la venta"],
    ],
  },
  {
    titulo: "Carrito",
    atajos: [
      [["Tab"], "Pasar entre precio y cantidad"],
      [["↑", "↓"], "En la cantidad: sumar o restar 1"],
      [["Enter"], "Volver al buscador"],
    ],
  },
];

const PESTANAS = [
  { id: "guia", texto: "Cómo se usa", icono: "fa-book-open" },
  { id: "pasos", texto: "Primeros pasos", icono: "fa-flag-checkered" },
  { id: "atajos", texto: "Atajos", icono: "fa-keyboard" },
];

function estaEscribiendo(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

function Atajos() {
  return (
    <div className="atajos-grupos">
      {GRUPOS.map((g) => (
        <section key={g.titulo}>
          <h3>{g.titulo}</h3>
          <dl>
            {g.atajos.map(([teclas, texto]) => (
              <div key={texto} className="atajo">
                <dt>
                  {teclas.map((t) =>
                    t === "código" ? (
                      <span key={t} className="atajo-texto">
                        código
                      </span>
                    ) : (
                      <kbd key={t}>{t}</kbd>
                    ),
                  )}
                </dt>
                <dd>{texto}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

function Guia({ sesion, alIr }) {
  const navigate = useNavigate();
  const [busqueda, setBusqueda] = useState("");
  const [abierta, setAbierta] = useState(null);
  const todas = useMemo(() => seccionesPara(sesion), [sesion]);
  const lista = useMemo(() => {
    if (!busqueda.trim()) return todas;
    const ids = new Set(todas.map((s) => s.id));
    return buscarSecciones(busqueda, sesion, 20).filter((s) => ids.has(s.id));
  }, [busqueda, sesion, todas]);

  return (
    <div className="ayuda-guia">
      <input
        type="search"
        className="ayuda-buscar"
        placeholder="Buscá una duda: cerrar la caja, fiado, Excel..."
        aria-label="Buscar en la ayuda"
        value={busqueda}
        onChange={(e) => {
          setBusqueda(e.target.value);
          setAbierta(null);
        }}
        autoFocus
      />
      {lista.length === 0 ? (
        <p className="ayuda-vacio">
          No encontré nada con eso. Probá con otras palabras o preguntale al chat (F7).
        </p>
      ) : (
        <div className="ayuda-secciones">
          {lista.map((s, i) => {
            const abiertaEsta = abierta === s.id || (busqueda.trim() && abierta === null && i === 0);
            return (
              <section key={s.id} className={`ayuda-seccion ${abiertaEsta ? "abierta" : ""}`}>
                <button
                  type="button"
                  className="ayuda-seccion-titulo"
                  aria-expanded={!!abiertaEsta}
                  onClick={() => setAbierta(abiertaEsta ? "" : s.id)}
                >
                  <span>{s.titulo}</span>
                  <i className={`fa-solid ${abiertaEsta ? "fa-chevron-up" : "fa-chevron-down"}`} aria-hidden="true"></i>
                </button>
                {abiertaEsta && (
                  <div className="ayuda-seccion-cuerpo">
                    <TextoAyuda texto={s.texto} />
                    {s.destino && (
                      <button
                        type="button"
                        className="ayuda-ir"
                        onClick={() => {
                          irA(s.destino, navigate);
                          alIr();
                        }}
                      >
                        Ir ahí <i className="fa-solid fa-arrow-right ms-1" aria-hidden="true"></i>
                      </button>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Pasos({ alIr }) {
  const guia = usePrimerosPasos();
  if (!guia.sesion) {
    return <p className="ayuda-vacio">Iniciá sesión con tu usuario (botón del candado) para ver tus primeros pasos.</p>;
  }
  return (
    <div>
      <p className="ayuda-intro">
        {guia.estado.completo
          ? "¡Listo! Ya hiciste todos los primeros pasos."
          : `Llevás ${guia.estado.hechos} de ${guia.estado.total}. Algunos se tildan solos cuando la app ve que ya están hechos.`}
      </p>
      <ListaPasos guia={guia} alIr={alIr} />
      {guia.oculto && !guia.estado.completo && (
        <button type="button" className="ayuda-ir mt-3" onClick={guia.mostrar}>
          Volver a mostrar la tarjeta de primeros pasos
        </button>
      )}
    </div>
  );
}

export default function CentroAyuda() {
  const sesion = useSesion();
  const [abierto, setAbierto] = useState(false);
  const [pestana, setPestana] = useState("guia");

  useEffect(() => {
    const alTeclear = (e) => {
      if (e.key === "?" && !estaEscribiendo(document.activeElement)) {
        e.preventDefault();
        setAbierto((a) => !a);
      }
    };
    const alPedir = (e) => {
      setPestana(e.detail || "guia");
      setAbierto(true);
    };
    window.addEventListener("keydown", alTeclear);
    window.addEventListener(EVENTO_ABRIR_AYUDA, alPedir);
    return () => {
      window.removeEventListener("keydown", alTeclear);
      window.removeEventListener(EVENTO_ABRIR_AYUDA, alPedir);
    };
  }, []);

  const cerrar = () => setAbierto(false);

  return (
    <>
      <button
        type="button"
        className="ayuda-btn"
        title="Ayuda: cómo se usa la app (tecla ?)"
        aria-label="Ayuda"
        onClick={() => {
          setPestana("guia");
          setAbierto(true);
        }}
      >
        <i className="fa-solid fa-question"></i>
      </button>

      <Modal show={abierto} onHide={cerrar} centered size="lg" contentClassName="atajos-modal ayuda-modal" scrollable>
        <Modal.Header closeButton>
          <Modal.Title>Ayuda</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="modo-ia ayuda-pestanas" role="tablist" aria-label="Secciones de la ayuda">
            {PESTANAS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={pestana === p.id}
                className={`modo-ia-opcion ${pestana === p.id ? "activo" : ""}`}
                onClick={() => setPestana(p.id)}
              >
                <i className={`fa-solid ${p.icono}`} aria-hidden="true"></i>
                {p.texto}
              </button>
            ))}
          </div>
          {pestana === "guia" && <Guia sesion={sesion} alIr={cerrar} />}
          {pestana === "pasos" && <Pasos alIr={cerrar} />}
          {pestana === "atajos" && <Atajos />}
        </Modal.Body>
      </Modal>
    </>
  );
}
