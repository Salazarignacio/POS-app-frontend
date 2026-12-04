import { QRCodeSVG } from "qrcode.react";
import { nombreMedio } from "../api/medios";
import { formatearCantidad, importe } from "../api/peso";
import { CONDICIONES_EMISOR, formatearCuit } from "../api/FacturacionService";
import "../style/Factura.css";

const plata = (n) => `$${Number(n || 0).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fechaAR = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
const condicionEmisor = (valor) =>
  valor === "MONOTRIBUTO" ? "Responsable Monotributo" : CONDICIONES_EMISOR.find((c) => c.valor === valor)?.texto ?? "";

// Leyenda obligatoria en una Factura A a un monotributista (Ley 27.618)
const LEYENDA_MONOTRIBUTO =
  "El crédito fiscal discriminado en el presente comprobante sólo podrá ser computado a efectos del Régimen de " +
  "Sostenimiento e Inclusión Fiscal para Pequeños Contribuyentes de la Ley N° 27.618";
const MONOTRIBUTISTAS = new Set([6, 13, 16]);

/**
 * Ticket que se imprime: factura electrónica (A, B o C, con CAE y QR) si está autorizada; si no, ticket de control.
 * lineas: [{ articulo, cantidad, precio, porPeso, iva }]. comprobante: el que devolvió el servidor (o null).
 * asociado: en una nota de crédito, la factura que anula.
 */
export default function TicketImpreso({
  negocio,
  lineas,
  subtotal,
  descuento,
  total,
  articulos,
  fecha,
  hora,
  usuario,
  cobro,
  comprobante,
  asociado,
  txId,
}) {
  const fiscal = comprobante?.estado === "AUTORIZADO";
  const letraA = fiscal && comprobante.letra === "A";
  const esNotaCredito = fiscal && comprobante.nombre?.startsWith("Nota");

  // En la Factura A los precios van sin IVA; el IVA se suma abajo por alícuota
  const neto = (precio, iva) => (letraA ? Math.round((precio / (1 + (Number(iva) || 21) / 100)) * 100) / 100 : precio);
  const sumaLineas = lineas.reduce((s, l) => s + importe(neto(l.precio, l.iva), l.cantidad), 0);
  const bonificacionNeta = letraA ? Math.round((sumaLineas - comprobante.neto) * 100) / 100 : 0;

  return (
    <div className="printable-ticket">
      <div className="ticket-header">
        <h1 className="ticket-brand">{negocio.nombre.toUpperCase()}</h1>
        {fiscal ? (
          <div className="ticket-store-info factura-emisor">
            {negocio.razonSocial && <p className="fw-bold">{negocio.razonSocial}</p>}
            {negocio.direccion && <p>{negocio.direccion}</p>}
            <p>CUIT: {formatearCuit(negocio.cuit)}</p>
            {negocio.ingresosBrutos && <p>Ing. Brutos: {negocio.ingresosBrutos}</p>}
            {negocio.inicioActividades && <p>Inicio de actividades: {fechaAR(negocio.inicioActividades)}</p>}
            <p>{condicionEmisor(negocio.condicionIva)}</p>
          </div>
        ) : (
          <>
            <p className="ticket-subtitle">COMPROBANTE DE COMPRA</p>
            <div className="ticket-store-info">
              {negocio.direccion && <p>Dirección: {negocio.direccion}</p>}
              {negocio.telefono && <p>Tel: {negocio.telefono}</p>}
            </div>
          </>
        )}

        {fiscal && (
          <div className="factura-tipo">
            <span className="factura-letra">{comprobante.letra}</span>
            <div>
              <strong>{comprobante.nombre.replace(/ [ABC]$/, "").toUpperCase()}</strong>
              <span>Cód. {comprobante.codigoTipo}</span>
              <span>Nº {comprobante.numeroCompleto}</span>
            </div>
          </div>
        )}

        <div className="ticket-meta-info">
          <div><span>FECHA:</span> <span>{fiscal ? fechaAR(comprobante.fecha) : fecha}</span></div>
          <div><span>HORA:</span> <span>{hora}</span></div>
          {usuario && <div><span>ATENDIÓ:</span> <span>{usuario}</span></div>}
          {!fiscal && txId && <div><span>TRANS:</span> <span>#{txId}</span></div>}
        </div>

        {fiscal && (
          <div className="factura-receptor">
            {comprobante.docTipo === 99 ? (
              <p>A CONSUMIDOR FINAL</p>
            ) : (
              <>
                {comprobante.receptorNombre && <p className="fw-bold">{comprobante.receptorNombre}</p>}
                <p>
                  {comprobante.docTipo === 80 ? `CUIT: ${formatearCuit(String(comprobante.docNro))}` : `DNI: ${comprobante.docNro}`}
                </p>
                <p>{comprobante.condicionReceptorTexto}</p>
                {comprobante.receptorDomicilio && <p>{comprobante.receptorDomicilio}</p>}
              </>
            )}
          </div>
        )}
        {esNotaCredito && asociado && (
          <p className="factura-asociado">
            Anula {asociado.nombre} Nº {asociado.numeroCompleto} del {fechaAR(asociado.fecha)}
          </p>
        )}
      </div>

      <div className="ticket-divider-dashed"></div>
      <div className="ticket-table-header">
        <span>CANT / DETALLE</span>
        <span>{letraA ? "NETO" : "SUBTOTAL"}</span>
      </div>
      <div className="ticket-divider-dashed"></div>

      <div className="ticket-items">
        {lineas.map((l, i) => {
          const precio = neto(l.precio, l.iva);
          return (
            <div key={i} className="ticket-item-row">
              <div className="item-row-top">
                <span className="item-name">
                  {l.articulo.toUpperCase()}
                  {letraA && <small> ({Number(l.iva ?? 21).toLocaleString("es-AR")}%)</small>}
                </span>
              </div>
              <div className="item-row-bottom">
                <span className="item-qty-price">
                  {formatearCantidad(l.cantidad, l.porPeso)} x ${precio.toLocaleString("es-AR")}
                  {l.porPeso ? "/kg" : ""}
                </span>
                <span className="item-subtotal">${importe(precio, l.cantidad).toLocaleString("es-AR")}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="ticket-divider-dashed"></div>

      <div className="ticket-footer">
        <div className="footer-row">
          <span>CANT. ARTICULOS:</span>
          <span>{articulos}</span>
        </div>

        {letraA ? (
          <>
            {bonificacionNeta > 0.009 && (
              <div className="footer-row discount-row">
                <span>BONIFICACIÓN:</span>
                <span>-{plata(bonificacionNeta)}</span>
              </div>
            )}
            <div className="footer-row">
              <span>NETO GRAVADO:</span>
              <span>{plata(comprobante.neto)}</span>
            </div>
            {comprobante.alicuotas.map((a) => (
              <div key={a.codigo} className="footer-row">
                <span>IVA {a.porcentaje.toLocaleString("es-AR")}%:</span>
                <span>{plata(a.importe)}</span>
              </div>
            ))}
          </>
        ) : (
          descuento > 0 && (
            <>
              <div className="footer-row">
                <span>SUBTOTAL:</span>
                <span>{plata(subtotal)}</span>
              </div>
              <div className="footer-row discount-row">
                <span>DESCUENTO APLICADO:</span>
                <span>-{plata(descuento)}</span>
              </div>
            </>
          )
        )}

        <div className="footer-row-total">
          <span>TOTAL:</span>
          <span>{plata(fiscal ? comprobante.total : total)}</span>
        </div>

        {cobro && (
          <>
            <div className="footer-row">
              <span>PAGO:</span>
              <span>{nombreMedio(cobro.medioPago).toUpperCase()}</span>
            </div>
            {cobro.pagaCon != null && (
              <>
                <div className="footer-row">
                  <span>PAGA CON:</span>
                  <span>{plata(cobro.pagaCon)}</span>
                </div>
                <div className="footer-row">
                  <span>VUELTO:</span>
                  <span>{plata(cobro.vuelto)}</span>
                </div>
              </>
            )}
          </>
        )}

        {/* Factura B: IVA contenido (Régimen de Transparencia Fiscal al Consumidor, Ley 27.743) */}
        {fiscal && comprobante.letra === "B" && (
          <p className="factura-leyenda">
            Régimen de Transparencia Fiscal al Consumidor (Ley 27.743)
            <br />
            IVA contenido: {plata(comprobante.iva)}
          </p>
        )}
        {letraA && MONOTRIBUTISTAS.has(comprobante.receptorCondicion) && (
          <p className="factura-leyenda">{LEYENDA_MONOTRIBUTO}</p>
        )}
        {/* Observaciones con que ARCA autorizó el comprobante (por ejemplo, la 10217 sobre el crédito fiscal) */}
        {fiscal &&
          (comprobante.leyendas ?? []).map((l, i) => (
            <p key={i} className="factura-leyenda">
              {l}
            </p>
          ))}

        <div className="ticket-divider-dashed"></div>

        {fiscal ? (
          <div className="factura-cae">
            <QRCodeSVG value={comprobante.qr} size={112} level="M" />
            <div>
              <p>CAE: {comprobante.cae}</p>
              <p>Vto. CAE: {fechaAR(comprobante.caeVencimiento)}</p>
              <p className="fw-bold">Comprobante autorizado</p>
            </div>
          </div>
        ) : (
          <div className="factura-no-valido">
            <p>DOCUMENTO NO VÁLIDO COMO FACTURA</p>
            {comprobante?.estado === "PENDIENTE" && <p>Factura pendiente: se emite al volver la conexión con ARCA</p>}
          </div>
        )}

        <div className="thanks-section">
          <p className="thanks-title">¡GRACIAS POR SU COMPRA!</p>
          {!fiscal && <p className="thanks-subtitle">Conserve este ticket</p>}
        </div>
      </div>
    </div>
  );
}
