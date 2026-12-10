import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { esAdmin } from "../api/http";
import { NOMBRE_POR_DEFECTO, cargarNegocio } from "../api/NegocioService";
import { getUsuarios } from "../api/UsuarioService";
import { getAll } from "../api/ProductoService";
import { getVentas } from "../api/VentaService";
import { getCajaActual } from "../api/CajaService";
import useSesion from "../context/useSesion";
import {
  EVENTO_AVANCE,
  claveAvance,
  estadoPasos,
  guardarAvance,
  leerAvance,
  parsearAvance,
  pasosPara,
} from "./primerosPasos";

const fecha = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Se fija en el servidor qué pasos ya están hechos. Lo que no se pueda consultar queda como no hecho. */
async function detectar(sesion) {
  const ok = (promesa, condicion) => promesa.then(condicion).catch(() => false);
  if (esAdmin(sesion)) {
    const hace30 = new Date();
    hace30.setDate(hace30.getDate() - 30);
    const [negocio, usuarios, productos, venta] = await Promise.all([
      ok(cargarNegocio(), (n) => !!n?.nombre && n.nombre !== NOMBRE_POR_DEFECTO),
      ok(getUsuarios(), (u) => Array.isArray(u) && u.length > 0),
      ok(getAll(), (p) => Array.isArray(p) && p.length > 0),
      ok(getVentas(fecha(hace30), fecha(new Date())), (v) => Array.isArray(v) && v.length > 0),
    ]);
    return { negocio, usuarios, productos, venta };
  }
  return { caja: await ok(getCajaActual(), (c) => !!c) };
}

const suscribir = (aviso) => {
  window.addEventListener(EVENTO_AVANCE, aviso);
  return () => window.removeEventListener(EVENTO_AVANCE, aviso);
};

/**
 * Avance de los primeros pasos de la sesión actual. Lo detectado se guarda como hecho (una caja que se abrió
 * y después se cerró sigue contando). Devuelve { sesion, estado, oculto, tildar, ocultar, mostrar }.
 */
export default function usePrimerosPasos() {
  const sesion = useSesion();
  const usuario = sesion?.usuario ?? null;
  const rol = sesion?.rol ?? null;
  const crudo = useSyncExternalStore(suscribir, () => localStorage.getItem(claveAvance(sesion)));
  const avance = useMemo(() => parsearAvance(crudo), [crudo]);
  const [detectado, setDetectado] = useState({ usuario: null, datos: {} });

  // Al entrar y cada vez que se vuelve a la app, se mira en el servidor qué ya está hecho
  useEffect(() => {
    if (!usuario) return undefined;
    const quien = { usuario, rol };
    let vigente = true;
    const revisar = () =>
      detectar(quien).then((datos) => {
        if (!vigente) return;
        setDetectado({ usuario, datos });
        const nuevos = pasosPara(quien).filter((p) => p.auto && datos[p.auto]).map((p) => p.id);
        const actual = leerAvance(quien);
        if (nuevos.some((id) => !actual.hechos.includes(id))) {
          guardarAvance(quien, { ...actual, hechos: [...new Set([...actual.hechos, ...nuevos])] });
        }
      });
    revisar();
    window.addEventListener("focus", revisar);
    return () => {
      vigente = false;
      window.removeEventListener("focus", revisar);
    };
  }, [usuario, rol]);

  const datos = detectado.usuario === usuario ? detectado.datos : {};

  const tildar = (id, hecho) => {
    const actual = leerAvance(sesion);
    const hechos = hecho ? [...new Set([...actual.hechos, id])] : actual.hechos.filter((h) => h !== id);
    guardarAvance(sesion, { ...actual, hechos });
  };

  return {
    sesion,
    estado: estadoPasos(sesion, avance, datos),
    oculto: avance.oculto,
    tildar,
    ocultar: () => guardarAvance(sesion, { ...leerAvance(sesion), oculto: true }),
    mostrar: () => guardarAvance(sesion, { ...leerAvance(sesion), oculto: false }),
  };
}
