// Muestra el texto de una sección del manual: párrafos, viñetas ("- ") y negritas (**así**).

function conNegritas(linea) {
  return linea.split(/\*\*([^*]+)\*\*/g).map((parte, i) => (i % 2 === 1 ? <strong key={i}>{parte}</strong> : parte));
}

export default function TextoAyuda({ texto }) {
  const bloques = [];
  for (const linea of (texto ?? "").split("\n").map((l) => l.trim()).filter(Boolean)) {
    if (linea.startsWith("- ")) {
      const ultimo = bloques[bloques.length - 1];
      if (ultimo?.tipo === "lista") ultimo.items.push(linea.slice(2));
      else bloques.push({ tipo: "lista", items: [linea.slice(2)] });
    } else {
      bloques.push({ tipo: "parrafo", texto: linea });
    }
  }
  return (
    <div className="ayuda-texto">
      {bloques.map((b, i) =>
        b.tipo === "lista" ? (
          <ul key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{conNegritas(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{conNegritas(b.texto)}</p>
        ),
      )}
    </div>
  );
}
