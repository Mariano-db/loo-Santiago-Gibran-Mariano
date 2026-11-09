# A-Store — Frontend

Web en **HTML, CSS y JavaScript plano** (sin Node, sin build, sin librerías). La sirve el mismo servidor del backend, así que no hay nada que instalar: desde la raíz del proyecto basta con

```bash
python3 server.py
```

y abrir `http://127.0.0.1:8080/`.

## Páginas

| Archivo | Quién puede entrar | Qué hace |
|---|---|---|
| `index.html` | todos | Manda al login o a la tienda según haya sesión |
| `login.html` | todos | Inicio de sesión, "Explorar como invitado" y enlace al registro |
| `registro.html` | todos | Crear cuenta con validación de contraseña en vivo |
| `dashboard.html` | sesión (invitado incluido) | Tienda: catálogo con búsqueda, categorías y orden; detalle con color y talla; carrito lateral con cupón; menú de usuario |
| `checkout.html` | cliente registrado | Pago con tarjeta, transferencia, PayPal o efectivo; resumen y confirmación |
| `pedidos.html` | cliente registrado | Historial con estado, cancelar y solicitar devolución |
| `admin.html` | cuentas con permisos de administración | Panel: resumen, productos, alertas, pedidos, devoluciones, cupones, reportes y usuarios |
| `404.html` | — | La entrega el servidor cuando una dirección no existe |

El servidor decide quién recibe cada página (ver [Seguridad](#seguridad)); la tabla indica a quién le sirve de verdad.

## Estructura

```
frontend/
├── css/estilos.css        Variables de color, base, formularios, botones y transiciones entre páginas
├── css/dashboard.css      Tienda, diálogos, esqueletos de carga y animaciones
├── css/checkout.css       Pantalla de pago
├── css/pedidos.css        Historial de pedidos
├── css/admin.css          Panel de administrador
├── css/error.css          Página 404
├── js/guardia.js          Guardia de acceso del navegador (se carga en el <head>)
├── js/api.js              Cliente de la API: fetch, token y sesión
├── js/utilidades.js       Construcción segura de DOM, avisos, diálogos y esqueletos
├── js/formularios.js      Utilidades de login y registro
├── js/login.js, registro.js, inicio.js, error404.js
├── js/carrito.js          Carrito: estado del servidor y panel lateral
├── js/dashboard.js        Catálogo, filtros, detalle de producto y menú de usuario
├── js/checkout.js         Pago: método, validaciones, cobro y confirmación
├── js/pedidos.js          Historial, cancelar y devoluciones del cliente
├── js/admin-base.js       Panel: tablas, formularios y diálogos compartidos
├── js/admin-*.js          Una sección del panel cada uno
├── js/admin.js            Panel: acceso, menú, contadores y navegación
└── img/
    ├── logos/             logoAnahuac1.png (A-Store), A naranja.webp (favicon)
    ├── backgraund/        Fondos de login y registro
    └── productos/         Fotos de productos
```

## Tienda e invitados

El **invitado** puede ver el catálogo, buscar, filtrar y abrir el detalle de los productos, pero no agregar al carrito ni pagar. Al intentarlo aparece un aviso para crear una cuenta o iniciar sesión, y arriba de la tienda hay un banner con los mismos botones. El servidor también lo exige (responde 403), no solo la interfaz.

## Pago

Se llega con "Finalizar compra" desde el carrito. Solo compran los **clientes registrados**.

| Método | Datos que pide | Validación en el navegador (el servidor la repite) |
|---|---|---|
| Tarjeta | Número, vencimiento `MM/AA`, CVV | Algoritmo de Luhn, vigencia, 3 o 4 dígitos |
| Transferencia | Referencia bancaria | 6 a 20 letras o números |
| PayPal | Correo de la cuenta | Formato de correo |
| Efectivo | ID escolar (`00xxxx`) y monto con el que pagará | ID que empieza con `00` y tiene de 6 a 10 dígitos; monto ≥ total, con el cambio estimado |

El pago es una **simulación**: no hay pasarela real y no se cobra nada, y así se indica con una línea de texto al pie de la pantalla. Para probar con tarjeta usa `4111 1111 1111 1111`, cualquier vencimiento futuro y un CVV de 3 dígitos.

El **ID escolar** del pago en efectivo queda como referencia del pedido y lo ve el personal en su detalle. Al confirmar, el servidor descuenta el stock, guarda el pedido y vacía el carrito; si el stock cambió mientras pagabas, se avisa y el carrito se conserva.

## Mis pedidos

Se abre desde el menú de usuario o desde la confirmación de compra. Cada pedido muestra su estado y una barra de avance (Pagado → Preparando → Listo → Entregado); los cancelados y devueltos lo indican.

- **Cancelar pedido**: mientras esté pagado (aún no en preparación). Regresa los productos al inventario.
- **Solicitar devolución**: en pedidos entregados, durante 30 días. El personal la aprueba (se reembolsa el total) o la rechaza con un comentario, que verás en la tarjeta del pedido.

## Panel de administrador

Se abre desde el menú de usuario ("Panel de administrador", visible solo para cuentas con algún permiso) o en `admin.html`. Cada sección aparece solo si la cuenta tiene su permiso, y se pueden abrir por URL, por ejemplo `admin.html#pedidos`.

| Sección | Permiso | Qué permite |
|---|---|---|
| Resumen | cualquiera | Ventas, pedidos por atender, productos activos, poco stock, alertas, devoluciones, cupones y clientes |
| Productos | `GESTIONAR_PRODUCTOS` | Buscar y filtrar; crear, editar y eliminar; activar o desactivar; precio, stock, imagen y variantes |
| Alertas de stock | `GESTIONAR_PRODUCTOS` | Productos que bajaron a 10 piezas o menos; se cierran solas al reponer. Contador en el menú |
| Pedidos | `VER_VENTAS` | Ver todos y su detalle; cambiar el estado. Cancelar repone el stock |
| Devoluciones | `VER_VENTAS` | Aprobar (reembolsa y repone stock) o rechazar (con motivo). Contador en el menú |
| Cupones | `GESTIONAR_CUPONES` | Crear, editar, activar o desactivar y eliminar (porcentaje o monto fijo, con fechas) |
| Reportes | según el tipo | Ventas, productos más vendidos, inventario y clientes; por fechas; CSV o impresión |
| Usuarios | `GESTIONAR_USUARIOS` | Crear cuentas (cliente, vendedor, administrador), activar o desactivar, renombrar y restablecer contraseña |

## Fotos de productos

Cada producto tiene su foto en `frontend/img/productos/<categoria>/`, en formato **WebP** (unos 30 a 120 KB cada una). Los productos con color y talla (gorra y suéter) tienen **una foto por color**: al elegir el color en el detalle, la foto cambia.

```
frontend/img/productos/
├── accesorios/   llavero, sombrilla, parasol (cubresol), taza y pelota antiestrés
├── papeleria/    pluma, cuaderno, stickers y pines
├── termos/       termo de metal y termo plástico
├── peluche/      peluche de Leonel
├── ropa/gorras/  gorra_naranja, _blanca, _gris, _negra
├── ropa/sueteres/  sueter_naranja, _blanco, _gris, _negro
└── _originales/  fotos originales sin optimizar (no se publican en git)
```

**Cómo agregar o cambiar una foto**

1. Copia la imagen a la carpeta de su categoría. Conviene reducirla (lado mayor de ~1000 px) y guardarla en WebP o JPG.
2. En el panel, edita el producto y escribe su ruta en "Imagen", por ejemplo `img/productos/termos/termo_metal.webp`.
3. Para la foto de un color, ponla en `backend/data/productos.json` en el campo `imagen` de las variantes de ese color. Editar el producto desde el panel conserva las fotos de sus variantes.

Si el archivo no existe o el campo está vacío, la tienda deja ese espacio en blanco.

## Experiencia de uso

- **Esqueletos de carga**: mientras llegan los datos se muestran bloques grises animados con la forma de la pantalla (catálogo, pedidos, pago y cada sección del panel), en vez de una página vacía.
- **Transiciones entre páginas**: la cabecera se queda fija y el contenido se desliza suavemente (API *View Transitions*; en navegadores sin soporte, una aparición suave al cargar). Los diálogos y las tarjetas también entran con una animación corta.
- **Reducir movimiento**: si el sistema lo pide, se desactivan todas las animaciones.
- **Página 404** con el código HTTP correcto.
- **Responsivo**: pensado desde 320 px de ancho.
- **Accesibilidad**: etiquetas en formularios, foco visible, `aria-live` en avisos, diálogos nativos con foco atrapado.

## Seguridad

La seguridad real vive en el servidor; el navegador solo ayuda a que no haya parpadeos.

1. **El servidor decide qué páginas entrega**: sin una sesión válida, `dashboard`, `checkout` y `pedidos` responden `302` al login, y `admin.html` además exige una cuenta con permisos (si no, `302` a la tienda). El HTML ni siquiera se envía.
2. **La API valida cada petición** con el token y los permisos, así que saltarse la interfaz no sirve de nada.
3. **`js/guardia.js`** corre en el `<head>` y redirige antes de pintar si no hay sesión; también reacciona al botón "Atrás" tras cerrar sesión y al cierre de sesión en otra pestaña.
4. **Sin HTML inyectado**: los textos se insertan con `textContent` (`Ui.h`), nunca como HTML, y la política `Content-Security-Policy` solo permite scripts propios (por eso no hay `<script>` en línea).

## Notas

- La sesión se guarda en `localStorage` (`astore_token`, `astore_usuario`) y en una cookie `HttpOnly` que usa el servidor para las páginas.
- Los mensajes de error del servidor se muestran tal cual; los de validación de campos se calculan en el navegador y el servidor los vuelve a validar.
- `loginBackground.jpg` (7500 px, 2.6 MB) es el original; la web usa `loginBackground-2400.jpg` (170 KB). Si cambias la foto, vuelve a generar la reducida.
- Para cambiar colores, edita las variables al inicio de `css/estilos.css`.
