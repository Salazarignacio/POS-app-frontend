import { Form } from "react-bootstrap";

// Alícuotas de IVA de ARCA. El precio del producto es final (con IVA); esto sirve para la factura.
const ALICUOTAS_IVA = [21, 10.5, 27, 5, 2.5, 0];

/** IVA del producto. Con conCambio, la opción vacía es "no cambiar" (edición de varios productos). */
export default function SelectIva({ id, value, onChange, conCambio = false }) {
  return (
    <Form.Group className="mt-2">
      <Form.Label className="fw-bold" htmlFor={id}>
        IVA
      </Form.Label>
      <Form.Select id={id} name="iva" value={value ?? ""} onChange={onChange} className="input-pill">
        {conCambio && <option value="">No cambiar</option>}
        {ALICUOTAS_IVA.map((a) => (
          <option key={a} value={a}>
            {a.toLocaleString("es-AR")} %{a === 21 ? " (general)" : a === 10.5 ? " (alimentos básicos, etc.)" : ""}
          </option>
        ))}
      </Form.Select>
      <Form.Text className="opacity-75">El precio ya incluye el IVA: esto se usa para discriminarlo en la factura.</Form.Text>
    </Form.Group>
  );
}
