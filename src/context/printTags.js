import { createContext, useContext } from "react";

// Contexto de impresión de etiquetas. Lo provee PrintTagsProvider.
export const PrintContext = createContext();

export const usePrint = () => useContext(PrintContext);
