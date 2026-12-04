import { useEffect, useRef, useState } from "react";
import {
  buscarClientesFiscales,
  CONDICIONES_CLIENTE,
  FACTURA_CLIENTE,
  FACTURA_CONSUMIDOR_FINAL,
  formatearCuit,
  letraFactura,
  SIN_FACTURA,
  textoCondicion,
  UMBRAL_IDENTIFICACION,
} from "../api/FacturacionService";
import "../style/Factura.css";

const MODOS = [
  { valor: FACTURA_CONSUMIDOR_FINAL, texto: "Consumidor final", icono: "fa-user" },
  { valor: FACTURA_CLIENTE, texto: "Con CUIT", icono: "fa-building" },
  { valor: SIN_FACTURA, texto: "Sin factura", icono: "fa-receipt" },
];

/**
 * Qué comprobante se hace al cobrar. modo y cliente ({ documento, nombre, condicionIva, domicilio }) los guarda
 * el cartel que lo usa. Con CUIT busca clientes ya facturados para no escribirlos de nuevo.
 */
export default function ElegirFactura({ negocio, total, modo, cliente, onModo, onCliente }) {
  // Resultados de la última búsqueda, con el texto que se buscó (si cambió, ya no se muestran)
  const [encontrados, setEncontrados] = useState({ q: "", lista: [] });
  const [conDni, setConDni] = useState(false);
  const cuitRef = useRef(null);

  const condicion = modo === FACTURA_CLIENTE ? cliente.condicionIva : 5;
  const letra = modo === SIN_FACTURA ? null : letraFactura(negocio.condicionIva, condicion);
  const pideDni = modo === FACTURA_CONSUMIDOR_FINAL && (conDni || total >= UMBRAL_IDENTIFICACION || !!cliente.documento);

  // Busca clientes mientras se escribe el CUIT o el nombre (espera a que se deje de tipear)
  const busqueda = modo === FACTURA_CLIENTE ? (cliente.documento || cliente.nombre || "").trim() : "";
  useEffect(() => {
    if (busqueda.length < 3) return undefined;
    let vigente = true;
    const t = setTimeout(() => {
      buscarClientesFiscales(busqueda)
        .then((r) => vigente && setEncontrados({ q: busqueda, lista: Array.isArray(r) ? r.slice(0, 5) : [] }))
        .catch(() => vigente && setEncontrados({ q: busqueda, lista: [] }));
    }, 300);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [busqueda]);

  const elegirModo = (valor) => {
    onModo(valor);
    if (valor === FACTURA_CLIENTE) setTimeout(() => cuitRef.current?.focus(), 0);
  };

  const cambiar = (campo) => (e) => onCliente({ ...cliente, [campo]: e.target.value });

  const usar = (c) => {
    onCliente({
      documento: String(c.docNro),
      nombre: c.nombre ?? "",
      condicionIva: c.condicionIva,
      domicilio: c.domicilio ?? "",
    });
    setEncontrados({ q: "", lista: [] });
  };

  // Ya elegido de la lista: no se vuelve a sugerir lo mismo
  const sugerencias = busqueda.length >= 3 && encontrados.q === busqueda ? encontrados.lista : [];
  const visibles = sugerencias.filter((s) => String(s.docNro) !== String(cliente.documento).replace(/\D/g, ""));

  return (
    <div className="factura-elegir">
      <div className="factura-elegir-cabecera">
        <span className="caja-label mb-0">Comprobante</span>
        {letra && (
          <span className="factura-elegir-letra" title="La letra depende de tu condición y la del cliente">
            Factura {letra}
          </span>
        )}
      </div>
      <div className="factura-modos" role="radiogroup" aria-label="Comprobante">
        {MODOS.map((m) => (
          <button
            key={m.valor}
            type="button"
            role="radio"
            aria-checked={modo === m.valor}
            className={`factura-modo ${modo === m.valor ? "activo" : ""}`}
            onClick={() => elegirModo(m.valor)}
          >
            <i className={`fa-solid ${m.icono}`} aria-hidden="true"></i> {m.texto}
          </button>
        ))}
      </div>

      {modo === FACTURA_CONSUMIDOR_FINAL &&
        (pideDni ? (
          <div className="factura-campos">
            <input
              aria-label="DNI o CUIT del cliente"
              inputMode="numeric"
              autoComplete="off"
              placeholder={total >= UMBRAL_IDENTIFICACION ? "DNI o CUIT (obligatorio por el importe)" : "DNI o CUIT (opcional)"}
              value={cliente.documento ?? ""}
              onChange={cambiar("documento")}
            />
          </div>
        ) : (
          <button type="button" className="factura-link" onClick={() => setConDni(true)}>
            + Poner DNI del cliente
          </button>
        ))}

      {modo === FACTURA_CLIENTE && (
        <div className="factura-campos">
          <input
            ref={cuitRef}
            aria-label="CUIT del cliente"
            inputMode="numeric"
            autoComplete="off"
            placeholder="CUIT"
            value={cliente.documento ?? ""}
            onChange={cambiar("documento")}
            onBlur={(e) => onCliente({ ...cliente, documento: formatearCuit(e.target.value) })}
          />
          <input
            aria-label="Nombre o razón social"
            autoComplete="off"
            placeholder="Nombre o razón social"
            value={cliente.nombre ?? ""}
            onChange={cambiar("nombre")}
          />
          {visibles.length > 0 && (
            <ul className="factura-sugerencias" aria-label="Clientes ya facturados">
              {visibles.map((s) => (
                <li key={`${s.docTipo}-${s.docNro}`}>
                  <button type="button" onClick={() => usar(s)}>
                    <strong>{s.nombre}</strong> {formatearCuit(String(s.docNro))} · {textoCondicion(s.condicionIva)}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <select aria-label="Condición frente al IVA" value={cliente.condicionIva ?? ""} onChange={cambiar("condicionIva")}>
            <option value="">Condición frente al IVA…</option>
            {CONDICIONES_CLIENTE.map((c) => (
              <option key={c.id} value={c.id}>
                {c.texto}
              </option>
            ))}
          </select>
          <input
            aria-label="Domicilio (opcional)"
            autoComplete="off"
            placeholder="Domicilio (opcional)"
            value={cliente.domicilio ?? ""}
            onChange={cambiar("domicilio")}
          />
        </div>
      )}

      {modo === SIN_FACTURA && <p className="caja-ayuda mb-0 mt-2">Se imprime un ticket no válido como factura.</p>}
    </div>
  );
}
