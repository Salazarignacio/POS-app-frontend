import { useEffect, useState } from "react";
import { alCambiarSesion, leerSesion } from "../api/http";

/** Sesión actual (o null), actualizada al iniciar o cerrar sesión. */
export default function useSesion() {
  const [sesion, setSesion] = useState(leerSesion);
  useEffect(() => alCambiarSesion(() => setSesion(leerSesion())), []);
  return sesion;
}
