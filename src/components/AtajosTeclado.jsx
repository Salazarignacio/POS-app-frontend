import { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";

const GRUPOS = [
  {
    titulo: "Pestañas",
    atajos: [
      [["F1"], "Ventas (caja)"],
      [["F2"], "Edición"],
      [["F3"], "Balance"],
      [["F4"], "Historial"],
      [["F5"], "Fiado"],
      [["F6"], "IA Carga"],
      [["F7"], "Control de stock"],
      [["F7"], "Abrir o cerrar el chat de IA"],
      [["?"], "Mostrar esta ayuda"],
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

function estaEscribiendo(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export default function AtajosTeclado() {
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    const alTeclear = (e) => {
      if (e.key === "?" && !estaEscribiendo(document.activeElement)) {
        e.preventDefault();
        setAbierto((a) => !a);
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, []);

  return (
    <Modal show={abierto} onHide={() => setAbierto(false)} centered size="lg" contentClassName="atajos-modal">
      <Modal.Header closeButton>
        <Modal.Title>Atajos de teclado</Modal.Title>
      </Modal.Header>
      <Modal.Body>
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
      </Modal.Body>
    </Modal>
  );
}
