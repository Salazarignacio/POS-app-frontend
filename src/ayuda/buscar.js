// Busca en el manual las secciones que tienen que ver con una pregunta, para mostrarlas o mandárselas al chat.
import { NOMBRES_ROL } from "../api/http";
import { SECCIONES } from "./manual";

const normalizar = (t) =>
  (t ?? "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim();

// Palabras que aparecen en cualquier pregunta y no dicen de qué se trata
const VACIAS = new Set(
  "como hago hacer para que donde esta estan una uno unos unas los las del con por puedo quiero necesito tengo cual cuales cuando app sistema esto eso este esta ese esa algo mas muy pero sin sobre tiene hay ver sirve funciona".split(" "),
);

function palabrasDe(texto) {
  return [...new Set(normalizar(texto).split(" "))].filter((w) => w.length > 2 && !VACIAS.has(w));
}

// Lo que se compara de cada sección, ya normalizado (una sola vez)
const INDICE = SECCIONES.map((s) => ({
  seccion: s,
  titulo: ` ${normalizar(s.titulo)} `,
  claves: ` ${normalizar(s.claves)} `,
  texto: ` ${normalizar(s.texto)} `,
}));

// La palabra como comienzo de otra, sin las dos últimas letras para que coincidan las formas del verbo:
// "imprimió" encuentra "imprime", "cierro" encuentra "cierre" (como mínimo 5 letras, para no mezclar todo)
const raiz = (w) => (w.length > 5 ? w.slice(0, Math.max(5, w.length - 2)) : w);
const contiene = (campo, w) => campo.includes(` ${raiz(w)}`);

/**
 * Las secciones más relacionadas con la pregunta (las de más puntos primero), con disponible = si le
 * sirven a esa sesión. Sin palabras útiles o sin coincidencias, lista vacía.
 */
export function buscarSecciones(pregunta, sesion, limite = 3) {
  const palabras = palabrasDe(pregunta);
  if (!palabras.length) return [];
  const frase = ` ${normalizar(pregunta)} `;
  const puntuadas = [];
  INDICE.forEach((x, i) => {
    let puntos = 0;
    for (const w of palabras) {
      if (contiene(x.titulo, w)) puntos += 3;
      else if (contiene(x.claves, w)) puntos += 2;
      else if (contiene(x.texto, w)) puntos += 1;
    }
    if (puntos > 0 && x.seccion.siLaPregunta?.test(frase)) puntos += 3;
    if (puntos > 0) puntuadas.push({ ...x.seccion, puntos, i, disponible: disponiblePara(x.seccion, sesion) });
  });
  return puntuadas
    .sort((a, b) => b.puntos - a.puntos || a.i - b.i)
    .slice(0, limite)
    .map(({ i, ...s }) => s);
}

/** ¿La sección le sirve a esta sesión? Sin sesión (demo) se ve todo. */
export function disponiblePara(seccion, sesion) {
  return !sesion || !seccion.para || seccion.para(sesion);
}

export const seccionPorId = (id) => SECCIONES.find((s) => s.id === id) ?? null;

/**
 * La parte del prompt del chat para responder dudas de uso: quién pregunta, las reglas, el índice del manual
 * y el texto de las secciones relacionadas con la pregunta (solo esas, por el límite de Groq por minuto).
 */
export function ayudaParaIA(pregunta, sesion) {
  const quien = sesion
    ? `${sesion.usuario} (${NOMBRES_ROL[sesion.rol] ?? "sin rol"})`
    : "sin sesión iniciada (la app está en modo de solo lectura)";
  const relevantes = buscarSecciones(pregunta, sesion, 3);
  const indice = SECCIONES.map((s) => `${s.id}: ${s.titulo}`).join("; ");
  const textos = relevantes.length
    ? relevantes
        .map(
          (s) =>
            `[${s.id}] ${s.titulo}${s.disponible ? "" : " (ESTE USUARIO NO TIENE PERMISO: lo hace un administrador)"}\n${s.texto}`,
        )
        .join("\n\n")
    : "(ninguna sección coincide con la pregunta)";
  return `AYUDA DE USO DE LA APP:
USUARIO ACTUAL: ${quien}.
Si el usuario pregunta CÓMO se hace algo, DÓNDE está algo o QUÉ es algo de la app (en vez de pedirte que lo hagas):
- No ejecutes acciones de cambio: explicalo en "mensaje" usando SOLO el MANUAL de abajo, en pasos cortos con viñetas (-), en español rioplatense y tuteando.
- Nombrá solo pantallas, botones y teclas que aparecen en el MANUAL, con esos mismos nombres. Si el manual no dice el nombre de un botón, describí dónde está sin inventarle un nombre.
- Si el manual no lo cubre, decí en una frase que eso no lo tenés en la ayuda y sugerí consultar a quien instaló el sistema. No sugieras buscar opciones ni menús que no estén en el manual.
- Si la sección dice que este usuario no tiene permiso, NO le des los pasos: decile en una o dos frases que eso lo hace un administrador y que se lo pida.
- Si la sección sirve para llevarlo a la pantalla, agregá la acción open_help con su id (solo ids del índice). No cambia nada: muestra un botón "Ir ahí".
ÍNDICE DEL MANUAL: ${indice}
MANUAL (secciones relacionadas con la pregunta):
${textos}`;
}
