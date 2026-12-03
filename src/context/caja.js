import { createContext, useContext } from "react";

// El contexto va en su propio archivo para que CajaContext.jsx solo exporte componentes.
export const CajaContext = createContext(null);

/**
 * Caja del usuario con la sesión iniciada:
 * - caja: undefined mientras carga, null si está cerrada, o la caja abierta con su resumen
 * - recargar(): vuelve a leerla del servidor
 * - asegurarCaja(): resuelve cuando hay una caja abierta (si no hay, pide abrirla); rechaza si se cancela
 * - verCaja(): abre el panel de la caja (resumen, retiros, cierre)
 */
export const useCaja = () => useContext(CajaContext);
