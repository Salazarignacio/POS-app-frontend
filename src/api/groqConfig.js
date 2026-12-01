import { API_ROOT, apiFetch } from "./http";

// Modelos de Groq centralizados.
// Groq da de baja modelos periódicamente (ver https://console.groq.com/docs/deprecations).
// Si deja de funcionar la IA, revisar primero que estos IDs sigan vigentes.

// Modelo de texto (chat agente, edición de listas, prueba de conexión)
export const GROQ_TEXT_MODEL = "openai/gpt-oss-120b";

// Modelo con visión (lectura de imágenes en el import inteligente)
export const GROQ_VISION_MODEL = "qwen/qwen3.8-27b";

// La IA pasa por el backend, que agrega las API keys: el navegador nunca las ve.
// El cuerpo y la respuesta son los mismos que los de la API de Groq.
export const GROQ_CHAT_URL = `${API_ROOT}/ia/groq`;

// Gemini se usa solo para transcribir PDF.
export const GEMINI_MODEL = "gemini-flash-latest";

/**
 * Pide a Gemini (a través del backend) y devuelve el texto de la respuesta.
 * @param partes texto, o lista de textos y { inlineData: { data, mimeType } }
 */
export async function geminiTexto(partes) {
  const lista = Array.isArray(partes) ? partes : [partes];
  const res = await apiFetch(`${API_ROOT}/ia/gemini`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: lista.map((p) =>
            typeof p === "string"
              ? { text: p }
              : { inline_data: { mime_type: p.inlineData.mimeType, data: p.inlineData.data } },
          ),
        },
      ],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `Error en Gemini: ${res.status}`);
  return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
}

// Algunos modelos de razonamiento pueden devolver <think>...</think> o bloques ```json.
// Limpiamos eso antes de hacer JSON.parse.
export function cleanModelText(text = "") {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```(?:json)?/gi, "")
    .trim();
}
