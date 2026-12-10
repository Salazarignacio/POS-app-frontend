import { API_ROOT, apiFetch } from "./http";

/**
 * Estado de las copias de seguridad de la base (solo administradores).
 * { configurado, ultima, archivo, bytes, copiaExterna, error, alDia }, o null si no se pudo consultar.
 * Sin copias configuradas en el servidor (la demo en la nube) viene configurado: false y no hay nada que avisar.
 */
export async function getEstadoBackup() {
  try {
    const res = await apiFetch(`${API_ROOT}/backups/estado`);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** ¿Hay que avisarle al administrador? */
export const hayQueAvisar = (estado) => !!estado?.configurado && !estado.alDia;

/** "hoy 22:30", "ayer 22:30" o "08/12 22:30"; "nunca" sin fecha. */
export function cuandoFue(iso, ahora = new Date()) {
  if (!iso) return "nunca";
  const fecha = new Date(iso);
  const dos = (n) => String(n).padStart(2, "0");
  const hora = `${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
  const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((dia(ahora) - dia(fecha)) / 86_400_000);
  if (dias === 0) return `hoy ${hora}`;
  if (dias === 1) return `ayer ${hora}`;
  return `${dos(fecha.getDate())}/${dos(fecha.getMonth() + 1)} ${hora}`;
}
