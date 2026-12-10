import { describe, expect, it } from "vitest";
import { cuandoFue, hayQueAvisar } from "./BackupService";

describe("aviso de copias de seguridad", () => {
  it("solo avisa si hay copias configuradas y no están al día", () => {
    expect(hayQueAvisar(null)).toBe(false);
    expect(hayQueAvisar({ configurado: false, alDia: true })).toBe(false);
    expect(hayQueAvisar({ configurado: true, alDia: true })).toBe(false);
    expect(hayQueAvisar({ configurado: true, alDia: false })).toBe(true);
  });

  it("dice cuándo fue la última copia en palabras", () => {
    const ahora = new Date(2026, 11, 10, 9, 0);
    expect(cuandoFue(null, ahora)).toBe("nunca");
    expect(cuandoFue(new Date(2026, 11, 10, 2, 5).toISOString(), ahora)).toBe("hoy 02:05");
    expect(cuandoFue(new Date(2026, 11, 9, 22, 30).toISOString(), ahora)).toBe("ayer 22:30");
    expect(cuandoFue(new Date(2026, 11, 7, 22, 30).toISOString(), ahora)).toBe("07/12 22:30");
  });
});
