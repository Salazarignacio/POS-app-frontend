import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { esAdmin } from "../api/http";
import { cuandoFue, getEstadoBackup, hayQueAvisar } from "../api/BackupService";
import useSesion from "../context/useSesion";

// Se vuelve a consultar cada media hora: la copia diaria se hace con la app abierta
const CADA = 30 * 60 * 1000;

/**
 * Cartel rojo en la barra de pestañas, solo para el administrador, cuando las copias de seguridad de la base
 * fallaron o tienen más de un día. Perder las ventas o las cuentas de fiado es lo peor que puede pasar.
 */
export default function AvisoBackup() {
  const admin = esAdmin(useSesion());
  const [estado, setEstado] = useState(null);

  useEffect(() => {
    if (!admin) return undefined;
    let vigente = true;
    const consultar = () => getEstadoBackup().then((e) => vigente && setEstado(e));
    consultar();
    const intervalo = setInterval(consultar, CADA);
    return () => {
      vigente = false;
      clearInterval(intervalo);
    };
  }, [admin]);

  if (!admin || !hayQueAvisar(estado)) return null;

  const carpeta = estado.archivo?.replace(/[\\/][^\\/]*$/, "");
  const detalle = () =>
    toast.error(
      `${estado.error || "Las copias de seguridad no están al día."}\n\nÚltima copia buena: ${cuandoFue(estado.ultima)}.` +
        `\nRevisá backup.log en la carpeta de copias${carpeta ? ` (${carpeta})` : ""}` +
        ' o la tarea programada "POS - Copia de seguridad diaria".',
      { duration: 15000, id: "aviso-backup", style: { whiteSpace: "pre-line", maxWidth: 480 } },
    );

  return (
    <button type="button" className="aviso-backup" onClick={detalle} title="Ver qué pasó con las copias de seguridad">
      <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
      <span>Copia de seguridad: {estado.ultima ? `última ${cuandoFue(estado.ultima)}` : "nunca se hizo"}</span>
    </button>
  );
}
