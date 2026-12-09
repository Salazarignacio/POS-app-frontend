import { apiFetch } from "./http";
// Cruce de una lista de precios de proveedor con el catálogo propio.
// 1) Coincidencia exacta por código, 2) por nombre normalizado,
// 3) lo que queda: preselección por similitud y la IA elige entre pocos candidatos.

import { GROQ_TEXT_MODEL, GROQ_CHAT_URL, cleanModelText } from "./groqConfig";

const CANDIDATOS_POR_ITEM = 6;
const ITEMS_POR_LOTE = 25;

export function normalizar(str) {
  return (str ?? "")
    .toString()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/[^a-z0-9.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function soloDigitos(codigo) {
  const d = (codigo ?? "").toString().replace(/\D/g, "");
  return d.length >= 3 ? d : "";
}

// Palabras de relleno que no ayudan a distinguir productos
const RELLENO = new Set(["x", "de", "la", "el", "con", "sin", "y", "en", "por", "grs", "gr", "g", "un", "u", "ml", "cc", "lt", "l", "kg"]);

function tokens(str) {
  return normalizar(str)
    .split(" ")
    .filter((t) => t && !RELLENO.has(t));
}

// Similitud simple: palabras compartidas, con más peso a los números (tamaños, gramos, litros).
// Recibe las palabras ya separadas (Set) para no procesar los nombres del catálogo en cada comparación.
function similitud(ta, tb) {
  if (!ta.size || !tb.size) return 0;
  let puntos = 0;
  for (const t of ta) {
    if (tb.has(t)) puntos += /\d/.test(t) ? 2 : 1;
    else if (t.length >= 4) {
      for (const u of tb) {
        if (u.length >= 4 && (u.startsWith(t.slice(0, 4)) || t.startsWith(u.slice(0, 4)))) {
          puntos += 0.5;
          break;
        }
      }
    }
  }
  return puntos / Math.max(ta.size, tb.size);
}

// Dos palabras de 4 letras o más "se parecen" si empiezan igual (ver similitud)
const prefijo = (t) => (t.length >= 4 ? t.slice(0, 4) : null);

/**
 * Prepara el catálogo una sola vez: las palabras de cada nombre y un índice por palabra y por prefijo.
 * Un producto que no comparte ninguna palabra ni prefijo con el artículo puntúa 0, así que no hace falta
 * compararlo: con catálogos grandes (decenas de miles de productos) es la diferencia entre trabar la
 * pantalla medio minuto y responder al instante.
 */
export function indexarCatalogo(catalogo) {
  const palabras = catalogo.map((p) => new Set(tokens(p.articulo)));
  const porPalabra = new Map();
  const porPrefijo = new Map();
  const agregar = (mapa, clave, i) => {
    const lista = mapa.get(clave);
    if (lista) lista.push(i);
    else mapa.set(clave, [i]);
  };
  palabras.forEach((ts, i) => {
    for (const t of ts) {
      agregar(porPalabra, t, i);
      const pre = prefijo(t);
      if (pre) agregar(porPrefijo, pre, i);
    }
  });
  return { catalogo, palabras, porPalabra, porPrefijo };
}

/** Los productos más parecidos al artículo (ids), del más parecido al menos; empates en el orden del catálogo. */
export function candidatosPara(articulo, indice, cantidad = CANDIDATOS_POR_ITEM) {
  const ta = new Set(tokens(articulo));
  const posibles = new Set();
  for (const t of ta) {
    for (const i of indice.porPalabra.get(t) ?? []) posibles.add(i);
    const pre = prefijo(t);
    if (pre) for (const i of indice.porPrefijo.get(pre) ?? []) posibles.add(i);
  }
  const puntuados = [];
  for (const i of posibles) {
    const s = similitud(ta, indice.palabras[i]);
    if (s >= 0.25) puntuados.push({ i, s });
  }
  return puntuados
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, cantidad)
    .map((x) => indice.catalogo[x.i].id);
}

// Convierte "$1.234,50", "1234.5" o 1234.5 en número
export function parsearPrecio(valor) {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  let s = (valor ?? "").toString().replace(/[^\d.,]/g, "");
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) {
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (s.includes(",")) {
    s = /,\d{1,2}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function elegirConIA(lote, catalogoPorId) {
  const lineas = lote
    .map((item) => {
      const cands = item.candidatos
        .map((id) => {
          const p = catalogoPorId.get(id);
          return `    - id ${id}: ${p.articulo}${p.categoria ? ` (${p.categoria})` : ""}`;
        })
        .join("\n");
      return `[${item.indice}] En la lista: "${item.articulo}"\n  Candidatos:\n${cands}`;
    })
    .join("\n\n");

  const instruccion = `Sos un asistente de un almacén. Tenés que emparejar productos de la lista de precios de un proveedor con los productos del catálogo del comercio.
Para cada ítem de la lista elegí el candidato que sea EXACTAMENTE el mismo producto: misma marca, misma variedad y mismo tamaño o presentación.
Si ninguno es el mismo producto, usá null. Ante la duda, es mejor null que un emparejamiento equivocado.

Respondé solo con JSON con este formato:
{"matches":[{"i":<número del ítem>,"id":<id del candidato o null>,"confianza":"alta"|"media"|"baja"}]}

${lineas}`;

  const res = await apiFetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: GROQ_TEXT_MODEL,
      messages: [{ role: "user", content: instruccion }],
      temperature: 0,
      response_format: { type: "json_object" },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Error en Groq: ${res.status}`);
  const parsed = JSON.parse(cleanModelText(data.choices[0].message.content));
  return Array.isArray(parsed.matches) ? parsed.matches : [];
}

/**
 * @param lista     [{ codigo, articulo, precio }] extraído del archivo del proveedor
 * @param catalogo  productos propios (getAll)
 * @param onProgreso (texto) => void
 * @returns { coincidencias: [{ item, producto, origen, confianza }], sinEncontrar: [item] }
 */
export async function cruzarListaConCatalogo(lista, catalogo, onProgreso = () => {}) {
  const items = lista
    .map((it, indice) => ({ ...it, indice, precioLista: parsearPrecio(it.precio) }))
    .filter((it) => it.articulo && it.precioLista);

  const porCodigo = new Map();
  const porNombre = new Map();
  const catalogoPorId = new Map();
  for (const p of catalogo) {
    catalogoPorId.set(p.id, p);
    const c = soloDigitos(p.codigo);
    if (c) porCodigo.set(c, p);
    porNombre.set(normalizar(p.articulo), p);
  }

  const indice = indexarCatalogo(catalogo);
  const coincidencias = [];
  const pendientes = [];
  for (const it of items) {
    const c = soloDigitos(it.codigo);
    if (c && porCodigo.has(c)) {
      coincidencias.push({ item: it, producto: porCodigo.get(c), origen: "codigo", confianza: "alta" });
    } else if (porNombre.has(normalizar(it.articulo))) {
      coincidencias.push({ item: it, producto: porNombre.get(normalizar(it.articulo)), origen: "nombre", confianza: "alta" });
    } else {
      const candidatos = candidatosPara(it.articulo, indice);
      if (candidatos.length) pendientes.push({ ...it, candidatos });
    }
  }

  const sinCandidatos = items.filter(
    (it) => !coincidencias.some((c) => c.item.indice === it.indice) && !pendientes.some((p) => p.indice === it.indice),
  );
  const sinEncontrar = [...sinCandidatos];

  for (let i = 0; i < pendientes.length; i += ITEMS_POR_LOTE) {
    const lote = pendientes.slice(i, i + ITEMS_POR_LOTE);
    onProgreso(`La IA está comparando nombres (${Math.min(i + ITEMS_POR_LOTE, pendientes.length)} de ${pendientes.length})...`);
    let elegidos = [];
    try {
      elegidos = await elegirConIA(lote, catalogoPorId);
    } catch (err) {
      console.error("Error emparejando con IA:", err);
      throw new Error(`No se pudo comparar con la IA: ${err.message}`);
    }
    for (const it of lote) {
      const m = elegidos.find((e) => Number(e.i) === it.indice);
      const id = m && m.id != null ? Number(m.id) : null;
      // Solo se acepta un id que estaba entre los candidatos de ese ítem
      if (id != null && it.candidatos.includes(id)) {
        coincidencias.push({
          item: it,
          producto: catalogoPorId.get(id),
          origen: "ia",
          confianza: ["alta", "media", "baja"].includes(m.confianza) ? m.confianza : "baja",
        });
      } else {
        sinEncontrar.push(it);
      }
    }
  }

  // Si dos ítems de la lista apuntan al mismo producto, se queda el más confiable
  const rango = { alta: 3, media: 2, baja: 1 };
  const porProducto = new Map();
  for (const c of coincidencias) {
    const previo = porProducto.get(c.producto.id);
    if (!previo) {
      porProducto.set(c.producto.id, c);
    } else if (rango[c.confianza] > rango[previo.confianza]) {
      sinEncontrar.push(previo.item);
      porProducto.set(c.producto.id, c);
    } else {
      sinEncontrar.push(c.item);
    }
  }

  return {
    coincidencias: [...porProducto.values()].sort((a, b) => a.item.indice - b.item.indice),
    sinEncontrar: sinEncontrar.sort((a, b) => a.indice - b.indice),
  };
}

// Precio final según margen y redondeo
export function calcularPrecioNuevo(precioLista, margenPct, redondeo) {
  let p = precioLista * (1 + (Number(margenPct) || 0) / 100);
  if (redondeo > 0) p = Math.round(p / redondeo) * redondeo;
  else p = Math.round(p * 100) / 100;
  return p;
}
