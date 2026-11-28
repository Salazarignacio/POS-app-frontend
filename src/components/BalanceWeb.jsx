import { useEffect, useRef, useState } from "react";

const paletaActual = () => document.documentElement.dataset.paleta || "actual";

export default function BalanceWeb({ isDarkMode }) {
  const balanceUrl = import.meta.env.VITE_BALANCE_WEB_URL || "https://balance-five-gamma.vercel.app/";
  const iframeRef = useRef(null);
  const [paleta, setPaleta] = useState(paletaActual);

  // La paleta se elige con el botón de colores, que la guarda en <html data-paleta>
  useEffect(() => {
    const observer = new MutationObserver(() => setPaleta(paletaActual()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-paleta"] });
    return () => observer.disconnect();
  }, []);

  // Tema y paleta iniciales por la URL (para que no parpadee), una sola vez:
  // los cambios posteriores van por postMessage, sin recargar el Balance
  const [srcUrl] = useState(() => {
    const url = new URL(balanceUrl);
    url.searchParams.set("theme", isDarkMode ? "dark" : "light");
    url.searchParams.set("paleta", paletaActual());
    return url.toString();
  });

  const enviarTema = () => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: "THEME_CHANGE", theme: isDarkMode ? "dark" : "light", paleta },
      "*",
    );
  };

  useEffect(enviarTema, [isDarkMode, paleta]);

  return (
    <div className="balance-wrapper">
      <iframe
        ref={iframeRef}
        src={srcUrl}
        title="Balance"
        className="balance-iframe"
        onLoad={enviarTema}
      />
    </div>
  );
}
