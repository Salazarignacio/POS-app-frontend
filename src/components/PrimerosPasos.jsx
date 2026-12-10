import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { NOMBRES_ROL } from "../api/http";
import { irA } from "../ayuda/destino";
import usePrimerosPasos from "../ayuda/usePrimerosPasos";
import "../style/Ayuda.css";

const CLAVE_PLEGADA = "primerosPasos:plegada";

/** La lista de pasos con su tilde y el botón "Ir ahí" (en la tarjeta y en el centro de ayuda). */
export function ListaPasos({ guia, alIr }) {
  const navigate = useNavigate();
  const { estado, tildar } = guia;
  return (
    <ol className="pasos-lista">
      {estado.pasos.map((p) => (
        <li key={p.id} className={p.hecho ? "hecho" : ""}>
          <label className="pasos-check">
            <input
              type="checkbox"
              checked={p.hecho}
              disabled={p.automatico}
              title={p.automatico ? "La app ve que ya está hecho" : "Marcar como hecho"}
              onChange={(e) => tildar(p.id, e.target.checked)}
            />
            <span>
              <span className="pasos-texto">{p.texto}</span>
              <span className="pasos-detalle">{p.detalle}</span>
            </span>
          </label>
          {p.destino && !p.hecho && (
            <button
              type="button"
              className="ayuda-ir"
              onClick={() => {
                irA(p.destino, navigate);
                alIr?.();
              }}
            >
              Ir ahí
            </button>
          )}
        </li>
      ))}
    </ol>
  );
}

/**
 * Tarjeta de primeros pasos (abajo, al lado del chat): aparece al entrar hasta que se completan los pasos o se
 * oculta. Se puede volver a ver desde el centro de ayuda (tecla ?).
 */
export default function PrimerosPasos() {
  const guia = usePrimerosPasos();
  // Abierta la primera vez; después queda como la dejó el usuario (plegada no tapa el carrito)
  const [abierta, setAbierta] = useState(() => localStorage.getItem(CLAVE_PLEGADA) !== "1");
  const alternar = () =>
    setAbierta((a) => {
      localStorage.setItem(CLAVE_PLEGADA, a ? "1" : "0");
      return !a;
    });
  const { sesion, estado, oculto, ocultar } = guia;

  if (oculto || estado.completo) return null;

  return (
    <aside className={`pasos-tarjeta ${abierta ? "abierta" : ""}`} aria-label="Primeros pasos">
      <button
        type="button"
        className="pasos-cabecera"
        onClick={alternar}
        aria-expanded={abierta}
        title={`Primeros pasos: ${estado.hechos} de ${estado.total}`}
      >
        <i className="fa-solid fa-flag-checkered" aria-hidden="true"></i>
        <span>
          Primeros pasos{!sesion ? " · Demo" : sesion.rol !== "ADMIN" ? ` · ${NOMBRES_ROL[sesion.rol] ?? ""}` : ""}
        </span>
        <span className="pasos-progreso">
          {estado.hechos}/{estado.total}
        </span>
        <i className={`fa-solid ${abierta ? "fa-chevron-down" : "fa-chevron-up"}`} aria-hidden="true"></i>
      </button>
      {abierta && (
        <div className="pasos-cuerpo">
          <div className="pasos-barra" aria-hidden="true">
            <span style={{ width: `${(estado.hechos / estado.total) * 100}%` }} />
          </div>
          {!sesion && (
            <p className="pasos-demo">Así arranca el negocio con la app. En la demo podés recorrerlos con “Ir ahí”.</p>
          )}
          <ListaPasos guia={guia} />
          <div className="pasos-pie">
            <span>Dudas: tecla <kbd>?</kbd> o preguntale al chat.</span>
            <button type="button" className="pasos-ocultar" onClick={ocultar}>
              Ocultar
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
