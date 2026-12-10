// Manual de uso de la app. Lo muestra el centro de ayuda (tecla ?) y lo usa el chat para responder dudas.
// Cuando cambie algo de la app, actualizar acá la sección que corresponda (en el mismo PR).
//
// Cada sección:
// - id, titulo
// - destino: a dónde lleva "Ir ahí": { ruta, modo? } (una pestaña) o { panel } (usuarios, permisos, negocio, atajos)
// - para(sesion): si le sirve a ese usuario (sin la función, a todos). Sin sesión (demo) se ven todas.
// - claves: palabras con las que se suele preguntar (además del título y el texto)
// - texto: líneas simples; "- " es una viñeta y **así** va en negrita
import { esAdmin, permitido, puede } from "../api/http";

const admin = (s) => esAdmin(s);
const editaProductos = (s) => permitido(s, "PRODUCTO_EDITAR");

export const SECCIONES = [
  {
    id: "sesion",
    titulo: "Entrar con tu usuario",
    destino: null,
    claves: "login iniciar sesion entrar usuario contraseña candado salir cerrar sesion solo lectura demo",
    texto: `Cada persona entra con su usuario y contraseña desde el botón del **candado** (arriba a la derecha). Lo que vende o registra queda a su nombre.
- Sin sesión la app es de **solo lectura**: se puede mirar pero no vender ni cambiar nada.
- Para salir: candado → **Cerrar sesión**.
- Si olvidaste la contraseña, la cambia el administrador desde Usuarios.`,
  },
  {
    id: "caja",
    titulo: "Abrir y cerrar la caja",
    destino: { ruta: "/" },
    claves: "turno abrir caja abro cerrar caja cierro cierre efectivo inicial arqueo contar plata retiro ingreso sacar plata pagar proveedor falta sobra",
    texto: `Cada cajero tiene su caja. Se abre al cobrar la primera venta del turno: la app pide el **efectivo inicial** (puede ser 0).
- La barra de caja está en **Ventas**, arriba del ticket: desde ahí se ve la caja, se registran **retiros** (por ejemplo, pagarle a un proveedor) e **ingresos**, y se **cierra**.
- Para cerrar: se cuenta el efectivo y se escribe cuánto hay. Contá con cuidado: después de cerrar no se puede corregir.
- El cajero cierra **a ciegas**: no ve cuánto debería haber. Si faltó o sobró lo ve el administrador en Historial → Cajas.
- Un retiro puede necesitar autorización, según los permisos.`,
  },
  {
    id: "vender",
    titulo: "Vender y cobrar",
    destino: { ruta: "/" },
    claves: "vender venta cobrar ticket carrito buscar codigo de barras escanear lector medio de pago efectivo debito credito transferencia qr vuelto cantidad cancelar venta imprimir",
    texto: `En **Ventas (F1)** se busca el producto por código, nombre o categoría, o se escanea con el lector, y Enter lo agrega al carrito.
- Para agregar varias unidades: **3*** y el código (por ejemplo 3*7790001). Con el buscador vacío, **+** y **-** cambian la cantidad del último.
- En el carrito se pueden cambiar el precio y la cantidad. Bajar un precio lo marca en rojo y puede pedir autorización.
- **Cobrar e imprimir (F9)**: se elige el medio de pago con las teclas 1 a 5 (Efectivo, Débito, Crédito, Transferencia, QR). En efectivo se escribe con cuánto paga y muestra el vuelto.
- **Cancelar la venta (F10)**: lo que estaba en el carrito queda registrado como cancelado.
- Si el producto tiene poco stock igual se vende: el stock nunca frena una venta.`,
  },
  {
    id: "sin-cargar",
    titulo: "Vender algo que no está cargado",
    destino: { ruta: "/" },
    claves: "producto no cargado no existe no encuentro sin cargar fuera de catalogo articulo nuevo caramelos papitas suelto precio a mano",
    texto: `Si escaneás o escribís algo que no está en el catálogo (o tocás **Sin cargar**), se abre un cartel para escribir qué es, el precio y la cantidad.
- No descuenta stock y queda con ese nombre en el historial, para cargarlo después.
- Puede pedir la autorización de un encargado o del administrador (el cartel lo avisa).
- Lo que se vende siempre (caramelos, papitas) conviene cargarlo como producto con un código corto, así tiene precio fijo y aparece en los reportes.`,
  },
  {
    id: "por-peso",
    titulo: "Productos por peso (kilo)",
    destino: { ruta: "/edicion" },
    claves: "peso kilo kilos gramos balanza fiambre queso suelto granel por peso precio por kilo",
    texto: `Un producto **por peso** tiene precio por kilo y su stock se lleva en kilos. Se marca al crearlo o editarlo en **Edición**.
- Al venderlo, la app pide el peso: en kilos (0,350) o en gramos (350).
- Cuenta como un artículo en el ticket, pese lo que pese.`,
  },
  {
    id: "autorizacion",
    titulo: "Cuando la caja pide autorización",
    destino: null,
    claves: "autorizacion autorizar permiso encargado administrador descuento bajar precio retiro anular cartel pide contraseña no me deja",
    texto: `Algunas operaciones de un cajero (bajar un precio, hacer un descuento, retirar efectivo, anular, crear un cliente de fiado, vender algo sin cargar) pueden necesitar el visto bueno de un **encargado o del administrador**, según los permisos.
- Aparece un cartel que dice qué se está autorizando. La persona que autoriza escribe **su** usuario y contraseña en la misma caja; la sesión del cajero no cambia.
- La autorización sirve **solo para esa operación** y una sola vez.
- Si algo directamente no está permitido para tu rol, la app lo avisa: hay que pedírselo al administrador.`,
  },
  {
    id: "anular",
    titulo: "Anular una venta o hacer una devolución",
    destino: { ruta: "/historial" },
    para: (s) => puede(s, "VENTA_ANULAR"),
    claves: "anular venta devolucion devolver cliente devolvio error en la venta cobre mal nota de credito",
    texto: `Una venta ya cobrada se anula desde el **Historial** (o desde la caja), escribiendo el motivo, que queda registrado.
- Los productos vuelven al stock.
- Si se pagó en efectivo, la plata sale de la caja abierta de quien anula. Si era fiada, se descuenta de la cuenta del cliente.
- Si tenía factura electrónica, se emite la nota de crédito.
- Puede necesitar autorización, según los permisos.`,
  },
  {
    id: "fiado",
    titulo: "Fiado: clientes, límite y pagos",
    destino: { ruta: "/fiado" },
    claves: "fiado fiar cuenta corriente cliente debe deuda pago pagar cobrar fiado limite de credito whatsapp libreta anotar",
    texto: `Para fiar una venta: **F8** en la caja, escribís el nombre del cliente y Enter. Si no existe, se crea en el momento (puede pedir autorización).
- En **Fiado (F4)** se ve cuánto debe cada cliente, sus compras y pagos.
- Para registrar un pago: elegí el cliente → **Registrar un pago** (parcial o "Pagó todo").
- Si el cliente tiene WhatsApp cargado, se le puede mandar el resumen.
- Cada cliente puede tener un **límite de crédito** (lo fija el administrador). Fiar por encima del límite pide autorización.`,
  },
  {
    id: "productos",
    titulo: "Cargar y editar productos",
    destino: { ruta: "/edicion" },
    para: editaProductos,
    claves: "producto crear producto nuevo cargar producto editar cambiar precio stock categoria proveedor borrar eliminar aumentar precios porcentaje edicion multiple filtro",
    texto: `En **Edición (F2)** se crean, editan y borran productos y proveedores.
- Se puede filtrar por nombre, categoría, código o proveedor, y seleccionar varios para cambiarles el precio o aumentarlos un porcentaje de una vez.
- Cada cambio de precio o stock queda registrado en Stock → Movimientos.
- Para cargar muchos productos juntos conviene **IA Carga** (lista Excel o foto de la lista).`,
  },
  {
    id: "etiquetas",
    titulo: "Imprimir etiquetas de precio",
    destino: { ruta: "/edicion" },
    para: editaProductos,
    claves: "etiqueta etiquetas gondola cartel de precio imprimir precios",
    texto: `En **Edición (F2)** se seleccionan uno o varios productos y se imprimen sus etiquetas de precio para la góndola, en la impresora térmica.
- También se le puede pedir al chat: "imprimí las etiquetas de las galletitas".`,
  },
  {
    id: "lista-excel",
    titulo: "Cargar la lista de un proveedor desde Excel",
    destino: { ruta: "/import", modo: "excel" },
    para: editaProductos,
    claves: "excel planilla xlsx csv lista de precios proveedor importar cargar muchos productos ean columnas costo sugerido margen",
    texto: `En **IA Carga (F5) → Lista Excel** se sube el Excel del proveedor (con columnas de código, nombre y precio). No usa IA.
- La app reconoce solas las columnas por el título; si alguna no la reconoce, se elige a mano.
- Precio: el **sugerido** si viene; si no, el **costo más el margen** que elijas, con redondeo.
- Antes de guardar muestra nuevos, los que cambian de precio, sin cambios y con problemas. Se puede destildar lo que no se quiera.
- Los nuevos se cargan con stock 0. De los que ya existen (mismo código) se cambia **solo el precio**.`,
  },
  {
    id: "ia-carga",
    titulo: "Cargar productos con IA (foto, PDF o Word)",
    destino: { ruta: "/import", modo: "cargar" },
    para: editaProductos,
    claves: "foto imagen pdf word factura del proveedor leer lista ia carga escanear lista",
    texto: `En **IA Carga (F5) → Cargar productos** se sube una foto, PDF, Word o Excel de una lista y la IA arma los productos.
- Se revisan antes de guardar: conviene mirar códigos y precios, porque la IA puede equivocarse al leer.
- Si la lista es un Excel ordenado en columnas, es mejor **Lista Excel**: no se equivoca y es más rápida.`,
  },
  {
    id: "actualizar-precios",
    titulo: "Actualizar precios con la lista del proveedor",
    destino: { ruta: "/import", modo: "precios" },
    para: editaProductos,
    claves: "actualizar precios aumento lista nueva proveedor subir precios comparar margen redondeo deshacer",
    texto: `En **IA Carga (F5) → Actualizar precios** se sube la lista nueva del proveedor y la app la cruza con tus productos, aunque estén escritos distinto.
- Muestra precio actual, nuevo y cuánto cambia. Se puede tomar la lista como costo y sumar un margen, redondear y editar a mano.
- Solo cambia el precio, y se puede **deshacer**.`,
  },
  {
    id: "stock",
    titulo: "Stock: conteos, entradas y movimientos",
    destino: { ruta: "/stock" },
    para: (s) => ["STOCK_CONTEO", "STOCK_ENTRADA", "STOCK_VER"].some((a) => permitido(s, a)),
    claves: "stock inventario contar conteo mercaderia llego entrada remito faltante movimientos quien cambio",
    texto: `En **Stock (F6)**, según tus permisos:
- **Conteo**: contás un estante o una categoría sin ver lo que dice el sistema (con el lector, cada pasada suma 1). Al confirmar, el stock pasa a ser lo contado y se ve lo que falta.
- **Entrada de mercadería**: lo que llega se carga con el lector y se suma al stock.
- **Movimientos**: cada cambio de stock y de precio, con quién y cuándo.`,
  },
  {
    id: "historial",
    titulo: "Historial de ventas, cajas y reporte en PDF",
    destino: { ruta: "/historial" },
    para: (s) => permitido(s, "VENTAS_VER") || permitido(s, "CAJAS_VER"),
    claves: "historial ventas cuanto vendi reporte pdf informe cajas turnos mas vendidos ticket promedio reimprimir factura",
    texto: `En **Historial (F3)** se ven las ventas del período (Hoy, 7 días, 30 días, Este mes o fechas a elección): total, cantidad, ticket promedio, lo más vendido y el detalle de cada venta.
- **PDF**: arma el reporte del período para imprimir o guardar.
- **Cajas**: todos los turnos con su resultado (si faltó o sobró), y se puede cerrar la caja de otro usuario.
- También se le puede preguntar al chat: "¿cómo me fue hoy?".`,
  },
  {
    id: "usuarios",
    titulo: "Usuarios y roles",
    destino: { panel: "usuarios" },
    para: admin,
    claves: "usuario usuarios crear cajero empleado rol encargado administrador cambiar contraseña desactivar",
    texto: `Candado → **Usuarios**: se crea un usuario para cada persona que usa la caja.
- **Cajero**: vende y maneja su caja. **Encargado**: además puede autorizar y lo que le habilites. **Administrador**: todo.
- Desde ahí se cambia el rol, la contraseña o se **desactiva** a alguien (deja de poder entrar al instante).`,
  },
  {
    id: "permisos",
    titulo: "Permisos de cajeros y encargados",
    destino: { panel: "permisos" },
    para: admin,
    claves: "permisos que puede hacer cajero encargado habilitar autorizacion tope descuento maximo restablecer",
    texto: `Candado → **Permisos**: para cada acción y cada rol se elige **Permitido**, **Con autorización** o **No**.
- Algunas acciones tienen un **tope** (por ejemplo, el descuento máximo sin autorización).
- Los cambios valen al instante. **Restablecer** vuelve a los valores por defecto.`,
  },
  {
    id: "negocio",
    titulo: "Datos del negocio y factura electrónica",
    destino: { panel: "negocio" },
    para: admin,
    claves: "datos del negocio nombre direccion telefono ticket factura electronica arca afip cuit punto de venta factura a b c consumidor final",
    texto: `Candado → **Datos del negocio**: el nombre, la dirección y el teléfono van arriba en el ticket y en las etiquetas.
- Ahí también se activa la **factura electrónica (ARCA)**: razón social, CUIT, condición frente al IVA, punto de venta e inicio de actividades, y se usa **Probar conexión con ARCA**.
- Con la factura activa, al cobrar se elige **Consumidor final**, **Con CUIT** o **Sin factura**; la letra (A, B o C) sale sola.
- Activarla necesita además el certificado de ARCA instalado: lo configura quien instaló el sistema.`,
  },
  {
    id: "chat",
    titulo: "El asistente (chat)",
    destino: null,
    claves: "chat asistente ia inteligencia artificial preguntar voz microfono f7",
    texto: `El chat (**F7** o el botón flotante) responde dudas de cómo usar la app y hace cosas pedidas en palabras: "aumentá 10 % a las cervezas", "agregá 2 Coca al carrito", "¿cómo me fue hoy?", "pasame un PDF de las ventas de noviembre".
- Antes de cambiar precios o stock pide confirmación, y se puede deshacer.
- Necesita internet.`,
  },
  {
    id: "atajos",
    titulo: "Atajos de teclado",
    destino: { panel: "atajos" },
    claves: "atajos teclado teclas f1 f2 f9 rapido sin mouse",
    texto: `La app se usa casi sin mouse:
- **F1** Ventas, **F2** Edición, **F3** Historial, **F4** Fiado, **F5** IA Carga, **F6** Stock, **F7** chat.
- En la caja: **F9** cobrar, **F8** fiar, **F10** cancelar la venta.
- **?** abre esta ayuda. Para recargar la página, **Ctrl+R**.`,
  },
];

/** Las secciones que le sirven a esa sesión (sin sesión, todas). */
export function seccionesPara(sesion) {
  return SECCIONES.filter((s) => !sesion || !s.para || s.para(sesion));
}
