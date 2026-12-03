import { useCallback, useEffect, useRef, useState } from "react";
import { getCajaActual } from "../api/CajaService";
import { alCambiarSesion, leerSesion } from "../api/http";
import AbrirCajaModal from "../components/AbrirCajaModal";
import CajaModal from "../components/CajaModal";
import { CajaContext } from "./caja";

/**
 * Caja abierta del usuario, null si no tiene (o no hay sesión), undefined si no se pudo saber
 * (sin conexión): en ese caso se vuelve a preguntar al vender.
 */
const leerCaja = () => (leerSesion() ? getCajaActual().catch(() => undefined) : Promise.resolve(null));

export function CajaProvider({ children }) {
  const [caja, setCaja] = useState(undefined);
  const [pedirApertura, setPedirApertura] = useState(false);
  const [verPanel, setVerPanel] = useState(false);
  // Quien espera que se abra la caja (asegurarCaja): se resuelve al abrirla o se rechaza al cancelar
  const esperando = useRef(null);

  const recargar = useCallback(async () => {
    const actual = await leerCaja();
    setCaja(actual);
    return actual;
  }, []);

  // Al cargar la app y cada vez que se inicia o cierra sesión
  useEffect(() => {
    let vigente = true;
    const actualizar = () => leerCaja().then((actual) => vigente && setCaja(actual));
    actualizar();
    const desuscribir = alCambiarSesion(actualizar);
    return () => {
      vigente = false;
      desuscribir();
    };
  }, []);

  const asegurarCaja = useCallback(async () => {
    const actual = caja === undefined ? await recargar() : caja;
    if (actual) return actual;
    return new Promise((resolve, reject) => {
      esperando.current = { resolve, reject };
      setPedirApertura(true);
    });
  }, [caja, recargar]);

  const alAbrir = (nueva) => {
    setCaja(nueva);
    setPedirApertura(false);
    esperando.current?.resolve(nueva);
    esperando.current = null;
  };

  const alCancelarApertura = () => {
    setPedirApertura(false);
    esperando.current?.reject(new Error("Caja cerrada"));
    esperando.current = null;
  };

  /** Después de un 409 del servidor: la caja se cerró (por ejemplo, la cerró un administrador). */
  const marcarCerrada = useCallback(() => setCaja(null), []);

  return (
    <CajaContext.Provider
      value={{ caja, recargar, asegurarCaja, marcarCerrada, verCaja: () => setVerPanel(true), abrirCaja: () => setPedirApertura(true) }}
    >
      {children}
      <AbrirCajaModal show={pedirApertura} onAbrir={alAbrir} onCancelar={alCancelarApertura} />
      <CajaModal show={verPanel} caja={caja} onHide={() => setVerPanel(false)} onCambio={setCaja} />
    </CajaContext.Provider>
  );
}
