import { createContext } from "react";

// El contexto va en su propio archivo para que el componente proveedor
// (SmartImportContext.jsx) solo exporte componentes y el recargado en caliente funcione.
export const SmartImportContext = createContext();
