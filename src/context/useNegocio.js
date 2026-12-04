import { useEffect, useState } from "react";
import { alCambiarNegocio, cargarNegocio, leerNegocioGuardado } from "../api/NegocioService";

// Una sola consulta al servidor por carga de la página, aunque varios componentes usen el hook
let pedido = null;

/** Datos del negocio ({ nombre, direccion, telefono }), actualizados si un administrador los cambia. */
export default function useNegocio() {
  const [negocio, setNegocio] = useState(leerNegocioGuardado);
  useEffect(() => {
    const quitar = alCambiarNegocio(() => setNegocio(leerNegocioGuardado()));
    if (!pedido) {
      pedido = cargarNegocio().catch(() => {
        pedido = null; // sin conexión: se usa lo guardado y se reintenta la próxima vez
      });
    }
    return quitar;
  }, []);
  return negocio;
}
