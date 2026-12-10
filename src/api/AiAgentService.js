import { apiFetch, leerSesion } from "./http";
import { ayudaParaIA } from "../ayuda/buscar";
import { getAllProv } from './ProveedorService';
import { GROQ_TEXT_MODEL, GROQ_CHAT_URL, cleanModelText } from './groqConfig';
import { pareceConsultaDeVentas, armarResumenVentas } from './ResumenVentas';

// Minúsculas y sin tildes: "Jabón" y "jabon" son lo mismo
const sinTildes = (t) => (t ?? "").toString().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Elige los productos que se le mandan a la IA: los que más palabras del pedido tienen, con más peso
 * a las que aparecen en el nombre ("yerba taragui" pone primero las yerbas Taragui, no cualquier yerba).
 * Empates en el orden del catálogo. Sin coincidencias, una muestra del catálogo.
 */
export function productosRelevantes(prompt, productos, limite) {
  const palabras = [...new Set(sinTildes(prompt).split(/\s+/).filter((w) => w.length > 2))];
  if (!palabras.length) return productos.slice(0, limite);
  const puntuados = [];
  productos.forEach((p, i) => {
    const nombre = sinTildes(p.articulo);
    const resto = sinTildes(`${p.categoria ?? ""} ${p.codigo ?? ""} ${p.proveedorNombre ?? ""}`);
    let puntos = 0;
    for (const w of palabras) {
      if (nombre.includes(w)) puntos += 2;
      else if (resto.includes(w)) puntos += 1;
    }
    if (puntos > 0) puntuados.push({ p, i, puntos });
  });
  if (!puntuados.length) return productos.slice(0, limite);
  return puntuados
    .sort((a, b) => b.puntos - a.puntos || a.i - b.i)
    .slice(0, limite)
    .map((x) => x.p);
}

export async function processAiAction(prompt, currentProducts, history = []) {

  let suppliers = [];
  try {
    suppliers = await getAllProv();
  } catch (err) {
    console.error("Error fetching suppliers for AI context:", err);
  }

  // En consultas de ventas se mandan menos productos: el resumen de ventas ya ocupa
  // lugar y Groq gratis permite pocos tokens por minuto.
  const esConsultaVentas = pareceConsultaDeVentas(prompt, history);
  const limiteProductos = esConsultaVentas ? 10 : 40;

  // --- 1. RAG DINÁMICO (CLIENT-SIDE) ---
  // Los productos que más se parecen al pedido, para no saturar el contexto
  const relevantProducts = productosRelevantes(prompt, currentProducts, limiteProductos);

  const productContext = relevantProducts.map(p => ({
    id: p.id,
    articulo: p.articulo,
    precio: p.precio,
    stock: p.stock,
    categoria: p.categoria,
    proveedor: p.proveedorNombre || ''
  }));

  const suppliersContext = suppliers.map(s => ({
    id: s.id,
    nombre: s.nombre
  }));

  // --- 2. VENTAS: solo si la pregunta es sobre ventas, para no demorar el resto ---
  let salesSection = "";
  if (esConsultaVentas) {
    try {
      const resumen = await armarResumenVentas();
      salesSection = `

CONTEXTO DE VENTAS (calculado por el sistema a partir de las ventas registradas; montos en pesos argentinos):
${JSON.stringify(resumen)}

CÓMO RESPONDER PREGUNTAS DE VENTAS ("¿cómo me fue hoy?", "¿cuánto vendí ayer?", "¿qué se vendió más?"):
- Usá SOLO los números del CONTEXTO DE VENTAS. No calcules ni inventes cifras: si un dato no está, decilo.
- Respondé corto y concreto, en español rioplatense, con viñetas (-) y montos en formato $12.345.
- Para "¿cómo me fue hoy?": total vendido, cantidad de ventas, ticket promedio, lo más vendido y una comparación con ayer y con el mismo día de la semana pasada (usá "comparaciones").
- Si hoy no hay ventas, decilo y mencioná cómo fue el último día con ventas de "ultimos14DiasPorDia".
- Si el día todavía no terminó, aclaralo al comparar (por ejemplo "por ahora", "hasta las HH:MM").
- Estas preguntas son solo de consulta: devolvé "actions": [], salvo que pida un PDF, reporte o informe para imprimir o guardar (ver sales_pdf).`;
    } catch (err) {
      // Las ventas son solo para administradores: un cajero (o alguien sin sesión) no las puede consultar
      const sinPermiso = err.status === 401 || err.status === 403;
      if (!sinPermiso) console.error("Error armando el resumen de ventas:", err);
      salesSection = sinPermiso
        ? `

CONTEXTO DE VENTAS: no disponible para este usuario. Si preguntan por ventas, explicá que solo un administrador puede ver las ventas y que inicie sesión con un usuario administrador. No inventes cifras.`
        : `

CONTEXTO DE VENTAS: no disponible (no se pudo conectar con el servidor). Si preguntan por ventas, explicá que no se pudieron cargar y que revise que el backend esté corriendo. No inventes cifras.`;
    }
  }

  // --- 3. AYUDA DE USO: el manual de la app, solo las secciones que tienen que ver con la pregunta ---
  // (con la pregunta anterior también, para entender "¿y eso dónde está?")
  const anterior = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  const ayuda = ayudaParaIA(`${prompt} ${anterior}`, leerSesion());

  const hoy = new Date();
  const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  const diaHoy = hoy.toLocaleDateString("es-AR", { weekday: "long" });

  const systemPrompt = `Eres el "Cerebro" de un sistema de gestión comercial.
FECHA DE HOY: ${fechaHoy} (${diaHoy}).
Tu objetivo es ayudar al usuario a gestionar su inventario y ventas de forma ultra-eficiente.

REGLAS DE ORO:
1. MEMORIA: Revisa el historial de mensajes para entender referencias como "ese", "el anterior" o "subiles más".
2. MULTI-ACCIÓN: Puedes devolver una LISTA de acciones si el usuario pide varias cosas a la vez.
3. PRECISIÓN: Usa los datos del CONTEXTO DE PRODUCTOS y del CONTEXTO DE PROVEEDORES para ser exacto.
4. FORMATO: Cuando el usuario pida resúmenes, reportes de stock, listas de productos o comparaciones, escribe la respuesta en tu campo "mensaje" usando tablas markdown (ej: | Producto | Stock | Precio |) o listas con viñetas (-) para que se visualicen ordenadas y estéticas.

ESTRUCTURA DE RESPUESTA (JSON):
{
  "razonamiento": "Tu análisis paso a paso interno",
  "intent": "objetivo_general",
  "mensaje": "Mensaje final amigable redactado para el usuario (obligatorio si el usuario hace preguntas de stock, valorización, reporte, o si quieres confirmarle lo que vas a hacer)",
  "actions": [
    { "action": "nombre_accion", "params": { ... } }
  ]
}

ACCIONES DISPONIBLES:
- update_price: { "filter": "texto", "percentage": 1.10 } // 'filter' puede ser nombre, categoría, código o nombre del proveedor
- set_price: { "filter": "texto", "price": 1500 } // 'filter' puede ser nombre, categoría, código o nombre del proveedor
- update_stock: { "filter": "texto", "value": 10, "type": "set" | "add" } // 'filter' puede ser nombre, categoría, código o nombre del proveedor
- create_product: { "data": { "articulo": "...", "codigo": "...", "precio": 0, "stock": 0, "categoria": "...", "proveedorId": "id_proveedor_como_string_o_null" } }
- delete_product: { "filter": "texto" } // Eliminar productos que coincidan con el filtro
- add_to_cart: { "filter": "texto", "quantity": 1 }
- clear_cart: {}
- checkout: {}
- filter_view: { "filter": "texto" } // Filtrar la vista del catálogo (puede ser nombre de proveedor)
- print_labels: { "filter": "texto" }
- undo: {} // Deshacer la última acción de modificación (precio o stock)
- create_supplier: { "name": "Nombre del proveedor" }
- update_supplier: { "filter": "nombre_actual_del_proveedor", "name": "nuevo_nombre" }
- delete_supplier: { "filter": "nombre_del_proveedor" }
- open_help: { "seccion": "id_de_la_seccion" } // Muestra un botón "Ir ahí" a la pantalla de esa sección del manual (ver AYUDA DE USO). No cambia nada.
- sales_pdf: { "desde": "AAAA-MM-DD", "hasta": "AAAA-MM-DD" } // Abre el reporte del historial de ventas del período para imprimirlo o guardarlo como PDF. Usalo cuando pidan un PDF, reporte o informe de ventas. Calculá las fechas desde la FECHA DE HOY ("noviembre" = del 1 al 30 de noviembre; "esta semana" = desde el lunes hasta hoy; "hoy" = desde y hasta hoy). Si no dicen el período, usá los últimos 7 días. En "mensaje" solo confirmá el período: NO pongas montos ni cantidades, los calcula el sistema.

${ayuda}

CONTEXTO DE PROVEEDORES DISPONIBLES:
${JSON.stringify(suppliersContext)}

CONTEXTO DE PRODUCTOS RELEVANTES:
${JSON.stringify(productContext)}${salesSection}

EJEMPLO DE MULTI-ACCIÓN:
Usuario: "Aumentá 10% a los productos de Arcor, y creá el proveedor Pepsi"
Respuesta: {
  "razonamiento": "El usuario quiere dos cosas: cambio de precio de productos del proveedor Arcor y registrar un nuevo proveedor Pepsi.",
  "mensaje": "Entendido. Aumenté el precio de los productos de Arcor en un 10% y registré el nuevo proveedor 'Pepsi' en el sistema.",
  "actions": [
    { "action": "update_price", "params": { "filter": "Arcor", "percentage": 1.10 } },
    { "action": "create_supplier", "params": { "name": "Pepsi" } }
  ]
}`;

  // Preparamos los mensajes incluyendo el historial (solo rol y texto: la app guarda otros datos en cada mensaje)
  const messages = [
    { role: "system", content: systemPrompt },
    ...history.map(({ role, content }) => ({ role, content })),
    { role: "user", content: prompt }
  ];

  const pedir = () =>
    apiFetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: GROQ_TEXT_MODEL,
        messages,
        response_format: { type: "json_object" },
        temperature: 0.1
      })
    });

  try {
    let response = await pedir();
    let data = await response.json();

    // Límite gratuito de Groq por minuto: si la espera es corta, se reintenta solo una vez
    if (response.status === 429) {
      const espera = Number(data.error?.message?.match(/try again in ([\d.]+)s/i)?.[1]);
      if (espera && espera <= 15) {
        await new Promise((r) => setTimeout(r, (espera + 0.5) * 1000));
        response = await pedir();
        data = await response.json();
      }
      if (response.status === 429) {
        throw new Error(
          `La IA llegó al límite gratuito de uso por minuto. Esperá ${espera ? Math.ceil(espera) + " segundos" : "un momento"} y volvé a preguntar.`
        );
      }
    }
    if (!response.ok) throw new Error(data.error?.message || "Error en Groq");

    return JSON.parse(cleanModelText(data.choices[0].message.content));
  } catch (error) {
    console.error("Error en Advanced AI Agent:", error);
    throw error;
  }
}
