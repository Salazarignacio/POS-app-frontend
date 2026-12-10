// Manual de uso de la app. Lo muestra el centro de ayuda (tecla ?) y lo usa el chat para responder dudas.
// Cuando cambie algo de la app, actualizar acá la sección que corresponda (en el mismo PR).
//
// Cada sección:
// - id, titulo
// - destino: a dónde lleva "Ir ahí": { ruta, modo? } (una pestaña) o { panel } (usuarios, permisos, negocio, atajos)
// - para(sesion): si le sirve a ese usuario (sin la función, a todos). Sin sesión (demo) se ven todas.
// - claves: palabras con las que se suele preguntar (además del título y el texto)
// - siLaPregunta (opcional): si la pregunta normalizada coincide, la sección suma puntos extra
// - texto: líneas simples; "- " es una viñeta y **así** va en negrita
import { esAdmin, permitido, puede } from "../api/http";

const admin = (s) => esAdmin(s);
const editaProductos = (s) => permitido(s, "PRODUCTO_EDITAR");

export const SECCIONES = [
  {
    id: "sesion",
    titulo: "Entrar con tu usuario",
    destino: null,
    claves: "login iniciar sesion entrar usuario contraseña candado salir cerrar sesion solo lectura demo cambiar de usuario carrito de otro",
    texto: `Cada persona entra con su usuario y contraseña desde el botón del **candado** (arriba a la derecha). Lo que vende o registra queda a su nombre.
- Sin sesión la app es de **solo lectura** (lo avisa el cartel **Demo · solo lectura**, junto a las pestañas): se puede mirar pero no vender ni cambiar nada. Ese cartel también sirve para iniciar sesión.
- La sesión dura 12 horas; después la app pide entrar de nuevo.
- Cada usuario tiene **su propio carrito**: si otro entra en la misma computadora, ve el suyo, y al volver recuperás el tuyo tal como lo dejaste.
- Para salir: candado → **Cerrar sesión**.
- Si olvidaste la contraseña, la cambia el administrador desde Usuarios.`,
  },
  {
    id: "dia",
    titulo: "Un día en el negocio, de punta a punta",
    destino: { ruta: "/" },
    claves: "como empiezo como se usa explicame la app entera de punta a punta recorrido general dia tipico rutina primer dia resumen todo que hace para que sirve funciones",
    texto: `Así se usa la app en un día normal:
- **Al abrir**: cada uno entra con su usuario (candado, arriba a la derecha). En la primera venta, la caja pide el **efectivo inicial**.
- **Durante el día**: en **Ventas (F1)** se busca o escanea el producto, Enter, y **Cobrar (F9)**. Lo que no está cargado se vende con **Sin cargar**; a un cliente de confianza se le anota con **Fiar (F8)**.
- **Si llega mercadería**: en **Stock (F6)** → **Entrada de mercadería**. Si el proveedor cambió los precios, su lista se carga en **IA Carga (F5)**.
- **Si un cliente paga lo que debe**: en **Fiado (F4)** se registra el pago.
- **Al terminar**: barra de caja → **Ver / cerrar**, se cuenta el efectivo y se cierra.
- **Después**: en **Historial (F3)** el administrador ve cuánto se vendió, lo más vendido y cómo cerró cada caja, saca el PDF y, en **Tarjetas y QR**, compara lo cobrado con el posnet y la billetera.
Lo que se configura una sola vez (datos del negocio, usuarios y permisos) lo hace el administrador desde el candado. Para dudas: tecla **?** o el chat (**F7**).`,
  },
  {
    id: "caja",
    titulo: "Abrir y cerrar la caja",
    destino: { ruta: "/" },
    claves: "turno cambio de turno relevo otra caja abierta caja ocupada no me deja abrir la caja abrir caja abro cerrar caja cierro cierre efectivo inicial fondo de caja cambio del cajon arqueo contar plata retiro ingreso sacar plata pagar proveedor falta sobra",
    texto: `Cada cajero tiene su caja. Se abre al cobrar la primera venta del turno: la app pide contar el **efectivo inicial** que hay en el cajón (puede ser 0).
- Si el administrador fijó un **fondo de caja**, la caja se calcula desde ese fondo. Lo que cuenta el cajero al abrir queda anotado y, si no coincide con el fondo, el administrador lo ve marcado.
- La barra de caja está en **Ventas**, arriba del ticket; con la caja abierta dice **Ver / cerrar**. Desde ahí se ve la caja, se registran **retiros** (por ejemplo, pagarle a un proveedor) e **ingresos**, y se **cierra**.
- Para cerrar: se cuenta el efectivo y se escribe cuánto hay. Contá con cuidado: después de cerrar no se puede corregir.
- Hay **una sola caja abierta a la vez** (un solo cajón): si la caja de otro sigue abierta, la app no deja abrir otra. Quien la tiene la cierra contando, o un encargado desde Historial → Cajas. Para un relevo corto se puede salir dejándola abierta (la app lo pregunta).
- El cajero cierra **a ciegas**: no ve cuánto debería haber. Si faltó o sobró lo ve el administrador en Historial → Cajas.
- Un retiro puede necesitar autorización, según los permisos.`,
  },
  {
    id: "vender",
    titulo: "Vender y cobrar",
    destino: { ruta: "/" },
    claves: "vender venta cobrar ticket carrito buscar codigo de barras escanear lector medio de pago efectivo debito credito transferencia qr vuelto numero de operacion cupon cantidad cancelar venta imprimir",
    texto: `En **Ventas (F1)** se busca el producto por código, nombre o categoría, o se escanea con el lector, y Enter lo agrega al carrito.
- Para agregar varias unidades: **3*** y el código (por ejemplo 3*7790001). Con el buscador vacío, **+** y **-** cambian la cantidad del último.
- En el carrito se pueden cambiar el precio y la cantidad. Bajar un precio lo marca en rojo y puede pedir autorización.
- **Cobrar (F9)**, el botón grande debajo del total: se elige el medio de pago con las teclas 1 a 5 (Efectivo, Débito, Crédito, Transferencia, QR). En efectivo se escribe con cuánto paga y muestra el vuelto. Con tarjeta, QR o transferencia se puede anotar el **número de operación o cupón** (opcional): ayuda a encontrar esa venta al comparar con el posnet o la billetera.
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
    texto: `En **Edición (F2)** se crean (**Nuevo producto**), editan y borran productos y proveedores.
- Se puede filtrar por nombre, categoría, código o proveedor, y tildar varios para cambiarles el precio o aumentarlos un porcentaje de una vez (**Edición múltiple**; se enciende al tildar).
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
- **Cajas**: todos los turnos con su resultado (si faltó o sobró, y si al abrir contaron distinto del fondo de caja), y se puede cerrar la caja de otro usuario.
- **Tarjetas y QR**: lo cobrado con débito, crédito, QR y transferencia, para comparar con el posnet y la billetera.
- También se le puede preguntar al chat: "¿cómo me fue hoy?".`,
  },
  {
    id: "fondo-caja",
    titulo: "Fondo de caja",
    destino: { ruta: "/historial" },
    para: admin,
    claves: "fondo de caja fondo fijo cambio cajon efectivo inicial declaro menos apertura diferencia al abrir cuanto dejo en la caja",
    texto: `El **fondo de caja** es el cambio que queda en el cajón para empezar cada turno. Se fija en **Historial (F3) → Cajas**, arriba de la lista (**Fijar fondo** o **Cambiar**).
- Con fondo, el efectivo esperado se calcula **desde el fondo y no desde lo que declara el cajero al abrir**: si alguien declara menos para quedarse con la diferencia, aparece como faltante al cerrar.
- Si al abrir el cajero contó otra cosa, su caja queda marcada (un aviso en la lista y el detalle en "Para revisar").
- El cajero no ve el fondo. Vale para las cajas que se abran desde que lo cambiás. Dejarlo vacío vuelve a usar lo que declara el cajero.`,
  },
  {
    id: "conciliacion",
    titulo: "Tarjetas y QR: comparar con el posnet y la billetera",
    destino: { ruta: "/historial" },
    para: (s) => permitido(s, "VENTAS_VER"),
    claves: "conciliacion conciliar tarjeta tarjetas debito credito qr mercado pago transferencia posnet lote cierre de lote billetera numero de operacion cupon no coincide cobro en efectivo y puso tarjeta",
    texto: `En **Historial (F3) → Tarjetas y QR** se ve, para el día elegido (la fecha **Hasta**), cuánto se cobró en el sistema con **débito, crédito, QR y transferencia**.
- El administrador escribe al lado lo que muestra el **posnet** (cierre de lote) o la **billetera** (Mercado Pago, home banking) para ese día, y la app marca la **diferencia**.
- Si el sistema dice más de lo que entró, puede ser una venta cobrada en efectivo y registrada como tarjeta o QR: la caja cierra justa, pero el faltante aparece acá.
- Tocando cada medio se ven todos los cobros con hora, cajero, monto y **número de operación**. Las ventas sin número quedan marcadas: son las primeras para revisar.`,
  },
  {
    id: "copias",
    titulo: "Copias de seguridad",
    destino: null,
    para: admin,
    claves: "copia de seguridad copias backup respaldo resguardo se rompio la computadora perder datos restaurar aviso rojo cartel rojo",
    texto: `La base se copia **sola todos los días** en la computadora del negocio (y queda guardada una copia por día durante un tiempo).
- Si una copia falla o no se hizo, al administrador le aparece un **cartel rojo** arriba, junto a las pestañas; tocándolo se ve qué pasó.
- Conviene llevarse cada tanto una copia a un pendrive o a la nube, por si se rompe la computadora.
- Restaurar una copia lo hace quien instaló el sistema.`,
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
    id: "problemas",
    titulo: "Problemas comunes y qué hacer",
    destino: null,
    // Si la pregunta habla de algo que falla, esta sección pesa más ("no imprime" es un problema, no cómo vender)
    siLaPregunta: /\b(no|nunca|error|falla|fallo|problema|colgo|trabo)\b/,
    claves: "problema error falla no anda no funciona no imprime ticket impresora papel no conecta servidor caido se colgo no carga lento chat no responde limite olvide contraseña sesion vencida me saco caja abierta ayer me equivoque boton apagado gris no aparece",
    texto: `- **No imprimió el ticket**: la venta igual quedó registrada. Revisá que la impresora esté prendida, con papel y elegida en el cartel de impresión, y reimprimilo desde **Historial** (botón **Reimprimir** en la venta), o pedíselo a quien tenga acceso al Historial.
- **Errores en todas las pantallas o no carga nada**: la computadora no llega al servidor del sistema. Recargá con **Ctrl+R**; si sigue, consultá a quien instaló el sistema.
- **Me pide iniciar sesión de nuevo**: la sesión dura 12 horas. Volvé a entrar con tu usuario.
- **Olvidé la contraseña**: la cambia el administrador desde **Usuarios**. Si el que la olvidó es el administrador, consultá a quien instaló el sistema.
- **El chat no responde o dice que llegó al límite**: usa internet y tiene un límite de uso por minuto. Esperá un momento y volvé a preguntar; el resto de la app funciona igual.
- **Me equivoqué en una venta**: se anula desde **Historial** (ver "Anular una venta o hacer una devolución").
- **No encuentro un producto**: probá con otra palabra o con el código. Si no está cargado, vendelo con **Sin cargar**.
- **Quedó abierta la caja de ayer**: cerrala desde la barra de caja (**Ver / cerrar**) contando el efectivo; la próxima venta abre una nueva.
- **Un botón está apagado o no aparece**: puede ser que tu usuario no tenga ese permiso. Lo configura el administrador en **Permisos**.`,
  },
  {
    id: "colores",
    titulo: "Colores y modo oscuro",
    destino: null,
    claves: "colores color tema paleta modo oscuro noche claro pantalla brillo luna aspecto cambiar color",
    texto: `Con los botones redondos de arriba a la derecha:
- **Luna**: modo oscuro, que cansa menos la vista de noche. Tocala otra vez para volver al claro.
- **Paleta**: el color principal de la app: Ámbar, Naranja tostado, Verde caja, Azul tinta o Ciruela.
- Queda guardado en esta computadora y no cambia ningún dato.`,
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
