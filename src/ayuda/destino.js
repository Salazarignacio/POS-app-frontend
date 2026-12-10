// Llevar al usuario a donde explica el manual: una pestaña (con el modo, en IA Carga) o un panel
// (usuarios, permisos y datos del negocio los abre el botón de sesión; atajos, el centro de ayuda).

export const EVENTO_PANEL = "ayuda:panel";
export const EVENTO_ABRIR_AYUDA = "ayuda:abrir";

/** destino: { ruta, modo? } o { panel }. navigate: el de react-router. */
export function irA(destino, navigate) {
  if (!destino) return;
  if (destino.ruta) {
    navigate(destino.ruta, destino.modo ? { state: { modo: destino.modo } } : undefined);
  } else if (destino.panel === "atajos") {
    abrirAyuda("atajos");
  } else if (destino.panel) {
    window.dispatchEvent(new CustomEvent(EVENTO_PANEL, { detail: destino.panel }));
  }
}

/** Abre el cartel de inicio de sesión (si no hay sesión). */
export function pedirLogin() {
  window.dispatchEvent(new CustomEvent(EVENTO_PANEL, { detail: "login" }));
}

/** Abre el centro de ayuda en una pestaña: "guia", "pasos" o "atajos". */
export function abrirAyuda(pestana = "guia") {
  window.dispatchEvent(new CustomEvent(EVENTO_ABRIR_AYUDA, { detail: pestana }));
}
