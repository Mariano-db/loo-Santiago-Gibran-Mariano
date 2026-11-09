# API HTTP de A-Store

Servidor hecho solo con el JDK (`com.sun.net.httpserver`), sin librerías. Habla JSON y sirve el frontend estático desde `frontend/`.

## Ejecutar

Lo más fácil, desde la raíz del repositorio: `python3 server.py` (compila si hace falta y acepta las mismas opciones de abajo).

A mano, desde `backend/`:

```bash
javac -d out $(find . -name "*.java")
java -cp out Api.ServidorApi
```

Opciones (todas opcionales):

| Opción | Por defecto | Para qué |
|---|---|---|
| `--port` | `8080` | Puerto |
| `--host` | `127.0.0.1` | Interfaz (usa `0.0.0.0` para abrirlo a la red) |
| `--data` | `data` | Carpeta con los `.json` |
| `--front` | `../frontend` | Carpeta del frontend estático |

Al arrancar, `http://127.0.0.1:8080/` sirve `frontend/index.html` y `/api/...` sirve la API.
Si no hay ningún usuario, crea el administrador inicial corriendo una vez la consola (`java -cp out Main`) o registrándote por la API y editando el rol en `data/usuarios.json`.

## Páginas protegidas

Además de la API, el servidor entrega la web. Con una dirección sin sesión válida (cookie) responde `302` al login y **no envía el HTML**:

| Página | Condición |
|---|---|
| `dashboard.html`, `checkout.html`, `pedidos.html` | Sesión válida (invitado incluido) |
| `admin.html` | Sesión de una cuenta con algún permiso de administración; si no, `302` a `dashboard.html` |
| `login.html`, `registro.html`, `index.html`, `404.html` | Públicas |

Una dirección que no existe devuelve `404.html` con estado 404 (y `404` en texto simple para archivos como `.js` o `.png`).

## Convenciones

- Cuerpos de petición y respuesta en JSON (`Content-Type: application/json`).
- **Autenticación**: `POST /api/login`, `/api/registro` o `/api/invitado` devuelven un `token`. Mándalo en cada petición como `Authorization: Bearer <token>`. Cada token tiene su propio carrito en el servidor y expira tras 12 h sin usarse.
- **Errores**: siempre `{"error": "mensaje"}` con el código HTTP que corresponda.
- **Sin CORS**: la web y la API comparten origen. La respuesta lleva `Content-Security-Policy`, `X-Frame-Options: DENY` y `nosniff`.
- **Cookie de sesión**: al iniciar sesión el servidor también envía `astore_sesion` (`HttpOnly`, `SameSite=Strict`). Sirve solo para que el servidor decida si entrega las páginas protegidas; **la API no la acepta**, solo `Authorization: Bearer`.
- Un solo hilo de negocio a la vez (cerrojo global): evita corrupción de los `.json` con peticiones simultáneas.

| Código | Cuándo |
|---|---|
| 400 | Datos faltantes o inválidos (JSON mal formado, campo obligatorio, valores fuera de rango) |
| 401 | Falta el token, expiró o las credenciales son incorrectas |
| 429 | Demasiados intentos de login fallidos (5 por cuenta en 10 min bloquean 5 min) |
| 402 | Pago rechazado |
| 403 | La cuenta no tiene el permiso o no puede hacer esa acción |
| 404 | El recurso o la ruta no existen |
| 405 | Método no permitido en esa ruta |
| 409 | Conflicto: stock insuficiente, SKU o código repetido, carrito vacío, cupón no válido |
| 500 | Error interno (se registra en la consola del servidor) |
| 503 | Demasiadas sesiones activas |

## Endpoints

### Públicos

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/salud` | Estado del servidor, nombre de la tienda y moneda |
| GET | `/api/categorias` | Categorías |
| GET | `/api/productos` | Productos activos. Filtros: `?categoriaId=1`, `?q=texto` (nombre, descripción o SKU) |
| GET | `/api/productos/{id}` | Detalle de un producto activo, con sus variantes |

### Sesión

| Método | Ruta | Cuerpo | Descripción |
|---|---|---|---|
| POST | `/api/registro` | `{nombre, email, password}` | Crea una cuenta de cliente e inicia sesión (201) |
| POST | `/api/login` | `{email, password}` | Inicia sesión |
| POST | `/api/invitado` | — | Sesión de invitado, solo para ver el catálogo: no puede agregar al carrito ni comprar (201) |
| POST | `/api/logout` | — | Cierra la sesión |
| GET | `/api/yo` | — | Usuario actual con su rol y permisos |

La contraseña pide mínimo 8 caracteres con al menos una letra y un número; el correo debe ser único.

### Carrito y compra (requieren token de una cuenta de cliente)

Los **invitados** solo pueden ver y buscar productos: agregar al carrito, aplicar cupón, pagar y ver pedidos responden `403` con el mensaje "Crea una cuenta o inicia sesion…". Las cuentas de administrador y vendedor tampoco compran. `GET /api/carrito` sí responde (vacío).

| Método | Ruta | Cuerpo | Descripción |
|---|---|---|---|
| GET | `/api/carrito` | — | Líneas, subtotal, descuento, cupón y total |
| POST | `/api/carrito/items` | `{productoId, varianteId?, cantidad?}` | Agrega (suma si ya está esa variante). `varianteId` es obligatorio si el producto tiene variantes. `cantidad` por defecto 1 |
| PUT | `/api/carrito/items/{indice}` | `{cantidad}` | Cambia la cantidad (0 elimina la línea) |
| DELETE | `/api/carrito/items/{indice}` | — | Elimina una línea |
| DELETE | `/api/carrito` | — | Vacía el carrito |
| POST | `/api/carrito/cupon` | `{codigo}` | Aplica un cupón vigente |
| DELETE | `/api/carrito/cupon` | — | Quita el cupón |
| POST | `/api/checkout` | ver abajo | Paga y crea el pedido (201). Solo clientes registrados |
| GET | `/api/pedidos` | — | Pedidos del cliente registrado |
| POST | `/api/pedidos/{id}/cancelar` | — | Cancela un pedido propio **pagado o pendiente**; regresa el stock. Si ya está en preparación, `409` |
| POST | `/api/pedidos/{id}/devolucion` | `{motivo}` | Solicita la devolución de un pedido propio **entregado** (hasta 30 días, una activa por pedido). `201` |
| GET | `/api/devoluciones` | — | Devoluciones del cliente y su estado |

**Cuerpo de `/api/checkout`** según `metodoPago`:

| `metodoPago` | Campos extra |
|---|---|
| `TARJETA` | `numeroTarjeta` (texto), `mesVencimiento`, `anioVencimiento`, `cvv` |
| `TRANSFERENCIA` | `referenciaBancaria` (6 a 20 letras o números) |
| `PAYPAL` | `cuentaPaypal` (correo) |
| `EFECTIVO` | `idEscolar` (empieza con `00`, de 6 a 10 dígitos, ej. `001234`) y `montoRecibido` (≥ total). La respuesta incluye `cambio` y el ID queda como referencia del pago |

El pago es **simulado**: valida los datos (Luhn, vigencia, formato) pero no hay pasarela real. Si el pago o el stock fallan, el carrito queda intacto.

### Administración

Requieren iniciar sesión con la cuenta que tenga el permiso indicado.

| Método | Ruta | Permiso | Descripción |
|---|---|---|---|
| GET | `/api/admin/productos` | `GESTIONAR_PRODUCTOS` | Todos los productos, incluidos los inactivos |
| GET | `/api/admin/productos/{id}` | `GESTIONAR_PRODUCTOS` | Un producto |
| POST | `/api/admin/productos` | `GESTIONAR_PRODUCTOS` | Crea. Obligatorios: `nombre`, `sku`, `precio`, `stock`, `categoriaId`. Opcionales: `descripcion`, `capacidad`, `dimensiones`, `marca`, `imagen`, `activo`, `variantes` |
| PUT | `/api/admin/productos/{id}` | `GESTIONAR_PRODUCTOS` | Edición parcial: solo cambia los campos enviados. Si envías `variantes`, reemplaza la lista |
| DELETE | `/api/admin/productos/{id}` | `GESTIONAR_PRODUCTOS` | Elimina |
| GET/POST | `/api/admin/cupones` | `GESTIONAR_CUPONES` | Lista / crea (`codigo`, `tipoDescuento` = `PORCENTAJE` o `MONTO_FIJO`, `valor`, `fechaInicio`, `fechaFin` en `AAAA-MM-DD`, `activo?`) |
| PUT/DELETE | `/api/admin/cupones/{id}` | `GESTIONAR_CUPONES` | Edita (parcial) / elimina |
| GET | `/api/admin/usuarios` | `GESTIONAR_USUARIOS` | Usuarios registrados (sin hash ni sal) |
| POST | `/api/admin/usuarios` | `GESTIONAR_USUARIOS` | Crea una cuenta: `{nombre, email, password, rol}` con `rol` = `CLIENTE`, `VENDEDOR` o `ADMINISTRADOR` (`201`) |
| PUT | `/api/admin/usuarios/{id}` | `GESTIONAR_USUARIOS` | Edición parcial: `activo`, `nombre`, `password` (restablecer). Desactivar o cambiar la clave cierra sus sesiones. No puedes desactivar tu propia cuenta ni al último administrador |
| GET | `/api/admin/alertas` | `GESTIONAR_PRODUCTOS` | Alertas de stock bajo (≤ 10 piezas); las pendientes se cierran solas al reponer |
| PUT | `/api/admin/alertas/{id}` | `GESTIONAR_PRODUCTOS` | Marca una alerta como atendida |
| GET | `/api/admin/devoluciones` | `VER_VENTAS` | Todas las solicitudes, con su pedido |
| PUT | `/api/admin/devoluciones/{id}` | `VER_VENTAS` | `{estado: APROBADA \| RECHAZADA, comentario}`. Aprobar reembolsa el total, repone el stock y marca el pedido `DEVUELTO`; rechazar exige comentario |
| GET | `/api/admin/reportes/{tipo}` | según tipo | Reporte en JSON o CSV. Ver abajo |
| GET | `/api/admin/pedidos` | `VER_VENTAS` | Todos los pedidos |
| PUT | `/api/admin/pedidos/{id}/estado` | `VER_VENTAS` | `{estado}`: `PENDIENTE`, `PAGADO`, `PREPARANDO`, `LISTO_PARA_RECOGER`, `ENTREGADO` o `CANCELADO`. Cancelar repone el stock; un pedido cancelado no se reactiva. `DEVUELTO` solo se alcanza aprobando una devolución |

### Reportes

`GET /api/admin/reportes/{tipo}?desde=AAAA-MM-DD&hasta=AAAA-MM-DD&formato=csv`

| `tipo` | Qué contiene | Permiso | ¿Usa fechas? |
|---|---|---|---|
| `ventas` | Pedidos del periodo, totales, descuentos y ventas por método de pago | `VER_VENTAS` | sí |
| `productos` | Productos más vendidos (unidades e ingresos) | `VER_VENTAS` | sí |
| `inventario` | Existencias, valor y situación de cada producto | `GESTIONAR_PRODUCTOS` | no |
| `clientes` | Compras y total gastado por cliente registrado | `GESTIONAR_USUARIOS` | sí |

Sin `formato` responde JSON `{titulo, periodo, columnas, filas, resumen}`. Con `formato=csv` descarga un archivo UTF-8 que abre bien en Excel. Los pedidos cancelados y devueltos no cuentan como venta.

Variante en `variantes`: `{sku, color?, talla?, modelo?, precioVenta?}` (el precio por defecto es el del producto).

## Ejemplos

```bash
curl -s localhost:8080/api/productos?q=termo

TOKEN=$(curl -s -X POST localhost:8080/api/login \
  -d '{"email":"cliente@correo.com","password":"Clave1234"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')

curl -s -X POST localhost:8080/api/carrito/items \
  -H "Authorization: Bearer $TOKEN" -d '{"productoId":1,"cantidad":2}'

curl -s -X POST localhost:8080/api/checkout \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"metodoPago":"PAYPAL","cuentaPaypal":"cliente@correo.com"}'
```

## Estructura del código (`backend/Api/`)

| Clase | Papel |
|---|---|
| `ServidorApi` | Arranque, tabla de rutas, CORS, errores y archivos estáticos |
| `Peticion` | Lee cuerpo JSON, parámetros y token; valida tipos |
| `Controlador*` | Catálogo, autenticación, carrito/checkout y administración |
| `Mapeadores` | Convierte objetos del dominio en JSON |
| `GestorSesiones`, `Sesion` | Tokens, usuario y carrito por sesión |
| `ContextoApi` | Repositorios y servicios compartidos |
