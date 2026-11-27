import { getAllProv } from './ProveedorService';
import { GROQ_TEXT_MODEL, GROQ_CHAT_URL, cleanModelText } from './groqConfig';

const GROQ_API_KEY = import.meta.env.VITE_GROQ_KEY || import.meta.env.VITE_GROQ_API_KEY;

export async function processAiAction(prompt, currentProducts, history = []) {
  if (!GROQ_API_KEY) {
    throw new Error("No se encontró la API KEY de Groq");
  }

  let suppliers = [];
  try {
    suppliers = await getAllProv();
  } catch (err) {
    console.error("Error fetching suppliers for AI context:", err);
  }

  // --- 1. RAG DINÁMICO (CLIENT-SIDE) ---
  // Filtramos los productos más relevantes basados en el prompt para no saturar el contexto
  const keywords = prompt.toLowerCase().split(' ').filter(w => w.length > 2);
  let relevantProducts = currentProducts.filter(p =>
    keywords.some(k =>
      p.articulo?.toLowerCase().includes(k) ||
      p.categoria?.toLowerCase().includes(k) ||
      p.codigo?.toLowerCase().includes(k) ||
      p.proveedorNombre?.toLowerCase().includes(k)
    )
  );

  // Si no hay coincidencias claras, enviamos una muestra general
  if (relevantProducts.length === 0) {
    relevantProducts = currentProducts.slice(0, 40);
  } else {
    relevantProducts = relevantProducts.slice(0, 40); // Limitamos a 40 para eficiencia
  }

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

  const systemPrompt = `Eres el "Cerebro" de un sistema de gestión comercial.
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

CONTEXTO DE PROVEEDORES DISPONIBLES:
${JSON.stringify(suppliersContext)}

CONTEXTO DE PRODUCTOS RELEVANTES:
${JSON.stringify(productContext)}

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

  // Preparamos los mensajes incluyendo el historial
  const messages = [
    { role: "system", content: systemPrompt },
    ...history,
    { role: "user", content: prompt }
  ];

  try {
    const response = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: GROQ_TEXT_MODEL,
        messages,
        response_format: { type: "json_object" },
        temperature: 0.1
      })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "Error en Groq");

    return JSON.parse(cleanModelText(data.choices[0].message.content));
  } catch (error) {
    console.error("Error en Advanced AI Agent:", error);
    throw error;
  }
}
