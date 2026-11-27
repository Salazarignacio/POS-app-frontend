// Modelos de Groq centralizados.
// Groq da de baja modelos periódicamente (ver https://console.groq.com/docs/deprecations).
// Si deja de funcionar la IA, revisar primero que estos IDs sigan vigentes.

// Modelo de texto (chat agente, edición de listas, prueba de conexión)
export const GROQ_TEXT_MODEL = "openai/gpt-oss-120b";

// Modelo con visión (lectura de imágenes en el import inteligente)
export const GROQ_VISION_MODEL = "qwen/qwen3.8-27b";

export const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

// Algunos modelos de razonamiento pueden devolver <think>...</think> o bloques ```json.
// Limpiamos eso antes de hacer JSON.parse.
export function cleanModelText(text = "") {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```(?:json)?/gi, "")
    .trim();
}
