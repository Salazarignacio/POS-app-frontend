# 🛒 POS – Frontend

Punto de venta (POS) para pequeños comercios: kioscos, almacenes y negocios de barrio. Permite vender rápido desde el mostrador, administrar productos y proveedores, llevar el fiado de los clientes y consultar las ventas, con un asistente de IA integrado.

Está pensado para usarse casi sin mouse: todo tiene atajo de teclado.

La aplicación consume la API REST de [POS-app-backend](https://github.com/Salazarignacio/POS-app-backend) (Java + Spring Boot).

🚀 **Demo:** [Ver aplicación](https://producto-front.vercel.app/)

---

## ⚙️ Tecnologías

* **React** (Vite) + **React Router**
* **React Bootstrap** y **React Hot Toast**
* **Groq AI**: `openai/gpt-oss-120b` para texto y `qwen/qwen3.8-27b` para imágenes (los modelos se configuran en `src/api/groqConfig.js`)
* **Google Gemini**: solo para leer PDF en la carga con IA
* Las llamadas a la IA pasan por el backend, que guarda las API keys
* **Mammoth.js** (Word) y **XLSX** (Excel)

---

## 🗂️ Pestañas

| Tecla | Pestaña | Para qué sirve |
|-------|---------|----------------|
| F1 | **Ventas** | La caja: buscar o escanear productos, armar el carrito, cobrar o fiar |
| F2 | **Edición** | Productos y proveedores: crear, editar, edición múltiple, filtros, etiquetas de precio |
| F3 | **Historial** | Ventas registradas por día, con detalle, totales y más vendidos, y la vista **Cajas** con todos los turnos |
| F4 | **Fiado** | Cuentas de clientes: lo que debe cada uno, movimientos y pagos |
| F5 | **IA Carga** | Cargar productos o actualizar precios desde la lista de un proveedor (con IA, o sin IA si es un Excel con columnas) |
| F6 | **Stock** | Conteos, entradas de mercadería y movimientos de stock |

La caja del turno (abrir, retiros e ingresos, cierre) se maneja desde la barra de caja arriba del ticket, en Ventas.

> Dentro de la app, F5 abre IA Carga en lugar de recargar la página. Para recargar, usá Ctrl+R.

---

## 📦 Funcionalidades

### 🛒 Caja (Ventas)
* Búsqueda por código, nombre o categoría con sugerencias, lector de código de barras y escaneo con la cámara del celular.
* Precio y cantidad editables en el carrito.
* **Cobrar e imprimir** (F9): registra la venta y descuenta el stock en una sola operación. Si el servidor no responde, ofrece imprimir el ticket igual.
* **Fiar** (F8): anota la venta en la cuenta de un cliente. Se escribe el nombre y Enter; si el cliente no existe, se crea en el momento.
* **Vender algo sin cargar**: si el código o el nombre no está en el catálogo (o con el botón **Sin cargar**), se abre un cartel para escribir qué es, el precio y la cantidad. No descuenta stock y queda con ese nombre (y el código escaneado, si lo hubo) en el historial, para cargarlo después. Sigue el permiso "Vender un artículo que no está en el catálogo": por defecto el cajero necesita autorización y el encargado no. Escanear otra vez el mismo código suma una unidad.
* Lo que se vende siempre (caramelos, papitas embolsadas) conviene cargarlo como producto con un código corto (`car`, `pap`), y lo que va suelto por kilo, como **producto por peso**: así tiene precio fijo, stock y aparece con su nombre en los reportes.
* El stock nunca bloquea una venta: baja hasta 0 como mínimo.

### 👥 Usuarios por cajero
* Cada cajero entra con su usuario y su contraseña; cada venta queda registrada a su nombre (se ve en el ticket y en el Historial).
* Un **cajero** ve Ventas y Fiado. Un **administrador** ve todo y maneja los usuarios desde el botón de sesión → **Usuarios** (crear, cambiar rol, cambiar contraseña, desactivar).

### 💵 Cobro y caja por turnos
* **Cobrar (F9)** abre un cartel para elegir el medio de pago con las teclas 1 a 5 (Efectivo, Débito, Crédito, Transferencia, QR). En efectivo se escribe con cuánto paga y muestra el vuelto. El ticket impreso incluye el medio de pago y el vuelto.
* Para vender hay que **abrir la caja** con el efectivo inicial: si está cerrada, la app lo pide al cobrar.
* Arriba del ticket se ve el estado de la caja y el efectivo que debería haber. Desde ahí se registran **retiros e ingresos** (por ejemplo, un pago a un proveedor) y se **cierra la caja**: se cuenta el efectivo y la app muestra si falta o sobra.
* En el **Historial**, cada venta muestra su medio de pago, hay totales por medio y una vista **Cajas** con todos los turnos, su resultado y la opción de cerrar la caja de otro usuario.

### 🔒 Control de empleados
* **Cierre ciego**: el cajero cuenta el efectivo sin ver cuánto debería haber. Si faltó o sobró lo ve solo el administrador.
* Si un cajero **baja un precio** (se marca en rojo en el carrito), aplica un **descuento** o **retira efectivo**, un administrador tiene que autorizarlo con su usuario y contraseña en la misma caja.
* Lo que se **saca del carrito** o se **cancela** sin cobrar queda registrado a nombre del cajero, y el administrador lo ve en el resumen de cada caja ("Para revisar").
* "Imprimir igual" cuando no se pudo registrar la venta queda solo para administradores.

### 🧾 Control del fiado
* Un cajero necesita que un administrador autorice cada **cliente nuevo** (en la caja o en la pestaña Fiado).
* Cada cliente puede tener un **límite de crédito** (lo fija el administrador al editarlo). Fiar por encima del límite necesita autorización, y la cuenta avisa "Pasó su límite".
* Cada compra y pago muestra quién lo registró. Editar y borrar clientes es solo para administradores.

### 📦 Control de stock (pestaña Stock, F6, según permisos)
* **Conteo**: se cuenta un estante o una categoría sin ver lo que dice el sistema (con el lector, cada pasada suma 1). Al confirmar, el stock pasa a ser lo contado y se ve lo que falta, en unidades y en pesos.
* **Entrada de mercadería**: lo que llega de los proveedores se carga con el lector y se suma al stock.
* **Movimientos**: cada cambio de stock y precio (ventas, entradas, conteos, ediciones, altas y bajas) con quién y cuándo, y la lista de conteos con su faltante.
* Lo que se está cargando queda guardado en el navegador hasta confirmar.

### 📒 Fiado
* Total que deben todos los clientes y lista ordenada por deuda.
* Movimientos de cada cliente: compras (con su detalle) y pagos.
* Pagos parciales o totales ("Pagó todo"), con nota opcional.
* **Enviar el resumen por WhatsApp** si el cliente tiene teléfono cargado.
* Las ventas fiadas se marcan en el Historial con el nombre del cliente.

### 📈 Historial
* Períodos rápidos (Hoy, 7 días, 30 días, Este mes) o fechas a elección.
* Total vendido, cantidad de ventas, ticket promedio y artículos.
* Ventas agrupadas por día, con el detalle de cada una.
* Los 5 productos más vendidos del período.
* **PDF** del período: total, ventas, ticket promedio, totales por medio de pago, más vendidos, totales por día y la lista de ventas (las anuladas aparecen tachadas y no suman). Se abre la ventana de impresión: se imprime o se elige **Guardar como PDF**.

> Solo incluye las ventas que se cobran o fían desde la caja. Si se cancela el carrito sin cobrar, esa venta no queda registrada.

### ❓ Ayuda dentro de la app
* **Centro de ayuda** (tecla `?` o el botón de ayuda, debajo del de sesión): **Cómo se usa** (el manual, con buscador y el botón **Ir ahí** que lleva a la pantalla), **Primeros pasos** y **Atajos**. Cada usuario ve solo lo que su rol puede hacer.
* **Primeros pasos**: una tarjeta al lado del chat con una lista corta. Para el administrador: datos del negocio, usuarios, permisos, cargar productos y una venta de prueba; para cajeros y encargados: abrir la caja, vender y cerrar. Lo que la app ve que ya está hecho se tilda solo; lo demás se tilda a mano. Se puede ocultar y volver a ver desde la ayuda.
* El manual está en `src/ayuda/manual.js`: **cuando cambie algo de la app, actualizar ahí la sección que corresponda** (lo usan la ayuda y el chat).

### 🤖 Asistente de IA (chat, F7)
* **Responde dudas de cómo usar la app** ("¿cómo cierro la caja?", "¿dónde cargo el Excel del proveedor?") con el manual: solo las secciones que tienen que ver con la pregunta, según el rol de quien pregunta (a un cajero no le explica lo que solo hace el administrador). Si no está en el manual no inventa: sugiere consultar a quien instaló el sistema. Ofrece el botón **Ir ahí**.
* Ejecuta acciones escritas en lenguaje natural: *"Aumentá 10% a las cervezas"*, *"Agregá 2 Coca al carrito"*, *"Creá el proveedor Pepsi"*. Varias acciones en un mismo mensaje.
* Responde preguntas de ventas con datos reales: *"¿Cómo me fue hoy?"*, *"¿Qué fue lo más vendido esta semana?"*. Los números los calcula la app y la IA solo redacta la respuesta.
* Arma el **PDF del historial de ventas**: *"Pasame un PDF de las ventas de noviembre"*, *"Reporte de esta semana para imprimir"*. La IA solo elige el período; el reporte es el mismo que el del botón PDF del Historial, con las ventas del servidor. Solo para quien puede ver el historial de ventas.
* Funciona aunque el backend no responda (en ese caso, sin datos del inventario).
* Entrada por voz.

### 🧠 IA Carga
* **Cargar productos**: lee fotos, PDF, Word o Excel de una lista y arma los productos para revisar antes de guardar. Al actualizar uno existente, conserva su proveedor y su stock si la lista no los trae.
* **Actualizar precios**: cruza la lista del proveedor con tus productos aunque estén escritos distinto (código, nombre y emparejamiento con IA entre pocos candidatos). Muestra precio actual, nuevo y variación; permite tomar la lista como costo y sumar un margen, redondear a $10, $50 o $100, editar a mano y deshacer. Solo cambia el precio.
* **Lista Excel** (sin IA): para el Excel de un proveedor que ya viene en columnas (código EAN, nombre, precio de costo y/o sugerido, categoría). Reconoce solas las columnas por sus títulos ("Cód. Barras", "Descripción", "P.V.P.", "Rubro"...), aunque no estén en la primera fila, y se pueden cambiar a mano. Precio: el sugerido si viene; si no, el costo más un margen, con redondeo. Antes de guardar muestra **nuevos**, **cambian de precio**, **sin cambios** y **con problemas** (sin código, nombre o precio, código repetido o EAN con el dígito verificador mal), y se puede destildar lo que no se quiera. Los nuevos se crean con stock 0 y el proveedor elegido; de los que ya existen (mismo código) se cambia **solo el precio**. Se guarda todo de una vez (hasta 20.000 productos) y queda en Stock → Movimientos.

### 🖨️ Etiquetas de precio
* Impresión de etiquetas para góndola en impresoras térmicas, de a una o varias juntas.

### 🎨 Apariencia
* **Modo claro y oscuro**.
* **5 paletas de colores** para elegir (Ámbar, Naranja tostado, Verde caja, Azul tinta y Ciruela), con contraste legible en ambos modos. La elección se guarda en el dispositivo.
* Diseño adaptado a celular.

---

## ⌨️ Atajos de teclado

Con **`?`** se abre la ayuda (pestaña **Atajos** para la lista completa).

| Atajo | Acción |
|-------|--------|
| F1 – F6 | Cambiar de pestaña |
| F7 | Abrir o cerrar el chat de IA |
| F8 | Fiar la venta actual |
| F9 o Ctrl+P | Cobrar e imprimir |
| F10 | Cancelar la venta |
| Enter | Agregar el código escrito o escaneado |
| `3*` + código | Agregar 3 unidades de una vez |
| `+` / `-` (buscador vacío) | Cambiar la cantidad del último producto |
| Esc | Cerrar sugerencias o borrar lo escrito |
| ↑ / ↓ en la cantidad | Sumar o restar 1 |

---

## 🚀 Instalación

```bash
npm install
npm run dev
```

### Tests y lint

```bash
npm test       # Vitest
npm run lint   # ESLint
```

Los tests cubren el cliente HTTP con sesión (`http.test.js`), el cruce de la lista de un proveedor con el catálogo (`PreciosIA.test.js`: precios como "$1.234,50", coincidencias por código y por nombre, y que solo se acepte lo que la IA elige entre los candidatos) y la detección de preguntas de ventas para el asistente.

### Variables de entorno (`.env`)

```env
VITE_API_URL=http://localhost:8080/api/productos
VITE_API_URL_PROV=http://localhost:8080/api/proveedores
```

Las URLs de ventas y clientes se derivan solas de `VITE_API_URL` (`/api/ventas` y `/api/clientes`). Se pueden definir aparte con `VITE_API_URL_VENTAS` y `VITE_API_URL_CLIENTES`.

> Vite lee el `.env` solo al arrancar: después de cambiarlo, reiniciá `npm run dev`.

> 🔑 Las API keys de Groq y Gemini **no van en el frontend**: se configuran en el backend (`GROQ_API_KEY`, `GEMINI_API_KEY`) y la app llama a la IA a través de `/api/ia`. Así nunca quedan dentro del JavaScript que descarga el navegador.

### 🔐 Sesión (demo de solo lectura)

Sin iniciar sesión se puede recorrer toda la app, consultar productos, ventas y fiado, y usar el asistente de IA. Para **crear, editar, borrar o vender** hay que iniciar sesión con el botón del candado (arriba a la derecha). Si se intenta un cambio sin sesión, el login se abre solo.

El usuario y la contraseña se configuran en el backend (`ADMIN_USER`, `ADMIN_PASSWORD`). El token se guarda en el navegador y se manda en cada pedido (`src/api/http.js`).
