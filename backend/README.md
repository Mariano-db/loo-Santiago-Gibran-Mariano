# A-Store — Backend

Esta carpeta es el backend del proyecto (ver el [README raíz](../README.md)). Los comandos y rutas de este documento son relativos a `backend/`.

Java puro, **sin librerías externas**: lógica de negocio, persistencia en archivos JSON, un parser de JSON propio y un servidor HTTP construido sobre `com.sun.net.httpserver` (parte del JDK).

## Qué hace

Modela una tienda en línea de merch: catálogo con variantes (color y talla), carrito, cupones, pagos simulados, pedidos, devoluciones, alertas de inventario, reportes y gestión de usuarios con roles y permisos.

| Área | Qué incluye |
|---|---|
| Catálogo | Productos, categorías y variantes persistidos en JSON |
| Cuentas | Registro, login, invitado (solo ve el catálogo), roles `CLIENTE`, `VENDEDOR`, `ADMINISTRADOR` y permisos |
| Compra | Carrito con validación de stock, cupones, checkout con 4 métodos de pago (simulados) y pedido persistido |
| Posventa | Cancelar pedidos (cliente), devoluciones (cliente solicita, personal resuelve) |
| Inventario | Stock por producto, **alertas de stock bajo** (patrón Observer) y reposición al cancelar o devolver |
| Reportes | Ventas, productos más vendidos, inventario y clientes; JSON o CSV |
| Administración | CRUD de productos y cupones, estados de pedido, usuarios (alta, desactivar, restablecer contraseña) |
| API HTTP | Todo lo anterior como JSON y las páginas del frontend. Ver [API.md](API.md) |
| Seguridad | Ver [Seguridad](#seguridad) |

**Sigue siendo esqueleto a propósito** (retorna valores por defecto: `0`, `false`, `null`, listas vacías): stock por variante y reservas (`Inventario/Reserva`, `MovimientoInventario`), `ServicioVentas`, facturación, proveedores e impresión/recogida. Ver [Pendientes](#qué-le-falta).

## Estructura

Cada carpeta es un paquete de Java (el nombre del paquete es el nombre de la carpeta):

| Paquete | Contenido |
|---|---|
| `Catalogo` | Producto, Categoria, EstadoProducto, VarianteProducto, Promocion |
| `clasecarrostotal` | CarritoCompra, ItemCarrito, DetalleCarrito, EstadoCarrito |
| `clasedescuentos` | Cupon (implementa EstrategiaDescuento), TipoDescuento, ReglaDescuento y variantes, SinDescuento, DescuentoMontoFijo |
| `clasepagos` | Pago y sus variantes (tarjeta, PayPal, efectivo, transferencia), EstrategiaPago |
| `claseprovedores` | Proveedor, OrdenCompra, DetalleOrdenCompra, Suministro (esqueleto) |
| `claseimpresion` | SolicitudImpresion, Recogida (esqueleto) |
| `clasereportes` | Reporte (Template Method), ReporteVentas / Productos / Inventario / Clientes, TablaReporte, GeneradorReportes |
| `claseseguridad` | Usuario y roles (Administrador, Vendedor, Cliente), Rol, Permiso, TipoCliente |
| `Exepciones` | Excepciones del dominio |
| `Facturacion` | Factura y DatosFiscales (esqueleto) |
| `Inventario` | Inventario (notifica observadores), ObservadorStock, NotificadorStockBajo, AlertaStock; Existencia, Reserva y MovimientoInventario (esqueleto) |
| `Servicios` | `ServicioClientes`, `ServicioPedidos` (checkout, cancelar, reponer stock), `ServicioDevoluciones`, `ServicioPagos`, `IRepositorio` y los repositorios JSON |
| `Ventas` | Pedido, DetallePedido, EstadoPedido, Devolucion, EstadoDevolucion (Orden y DetalleOrden ya no se usan) |
| `Api` | Servidor HTTP, rutas, controladores, sesiones y límite de intentos. Ver [API.md](API.md) |
| `Utils` | `ConfiguracionSistema` (singleton) y `HashUtil` (hash de contraseñas) |
| `Json` | Parser y escritor de JSON propios (`JsonLector`, `JsonEscritor`) |

En `backend/`: `Main.java` (consola), `MenuAdministrador.java` (panel de consola) y `API.md`. El punto de entrada web es `Api.ServidorApi`.

## Persistencia en JSON

| Archivo | Repositorio | Contenido |
|---|---|---|
| `data/categorias.json` | `RepositorioCategoriaJson` | Categorías |
| `data/productos.json` | `RepositorioProductoJson` | Catálogo, con variantes por color y talla en la ropa |
| `data/usuarios.json` | `RepositorioUsuarioJson` | Usuarios con rol, hash de contraseña, sal y permisos |
| `data/cupones.json` | `RepositorioCuponJson` | Cupones (porcentaje o monto fijo, con vigencia) |
| `data/pedidos.json` | `RepositorioPedidoJson` | Pedidos con líneas, cupón, descuento, método y referencia de pago |
| `data/alertas.json` | `RepositorioAlertaStockJson` | Alertas de stock bajo |
| `data/devoluciones.json` | `RepositorioDevolucionJson` | Solicitudes de devolución y su resolución |

Los archivos que no existen se crean con el primer registro. Los repositorios leen y escriben el archivo completo en cada operación, y el servidor atiende las peticiones de negocio de una en una (cerrojo global), lo que es suficiente a esta escala. Precios, stock y SKUs son valores de partida: edítalos en los `.json` sin tocar código.

> `usuarios.json` y `pedidos.json` contienen datos de personas (correos, hashes, compras). Considera no subirlos a un repositorio público.

## Usuarios, roles y permisos

- `Usuario` es abstracta: `Cliente` (registrado o invitado), `Vendedor` y `Administrador`.
- Permisos (`Permiso`): `GESTIONAR_USUARIOS`, `GESTIONAR_PRODUCTOS`, `GESTIONAR_CUPONES`, `VER_VENTAS`. `ADMINISTRADOR` tiene los cuatro, `VENDEDOR` solo `VER_VENTAS` (pedidos, devoluciones y reportes de ventas) y `CLIENTE` ninguno.
- Al registrarse: nombre no vacío, correo válido y único, y contraseña de mínimo 8 caracteres con letras y números.
- **Solo los clientes registrados compran.** El invitado ve el catálogo; administrador y vendedor no tienen carrito. La regla vive en `ServicioPedidos`, en la API y en la consola.
- Para tener un administrador la primera vez: deja `data/usuarios.json` como `[]` y arranca la consola (`Main`); te pide crear el administrador inicial.

## Seguridad

| Medida | Dónde |
|---|---|
| Contraseñas con **PBKDF2-HMAC-SHA256** (120 000 iteraciones y sal por usuario). Los hashes antiguos (SHA-256) se aceptan y se actualizan solos en el siguiente login | `Utils/HashUtil`, `ServicioClientes.iniciarSesion` |
| **Límite de intentos** de login: 5 fallos por cuenta y dirección en 10 min bloquean 5 min (30 por dirección bloquean 10 min). Responde `429` | `Api/LimitadorIntentos`, `ControladorAuth` |
| Mismo mensaje para "cuenta inexistente" y "contraseña incorrecta" | `ControladorAuth` |
| **Permisos en cada endpoint** del servidor, no solo en la interfaz | `Peticion.usuarioConPermiso`, controladores |
| **Páginas protegidas desde el servidor**: sin sesión no se entrega `dashboard`, `checkout`, `pedidos` ni `admin`; el panel exige un permiso de administración | `Api/ServidorApi` |
| Tokens aleatorios de 256 bits; caducan a las 12 h sin uso o 24 h en total; se cierran al desactivar la cuenta o cambiar su contraseña; tope de sesiones | `Api/GestorSesiones` |
| La cookie de sesión es `HttpOnly` y `SameSite=Strict`, y **no autentica la API** (la API usa `Authorization: Bearer`), así que no hay CSRF | `ControladorAuth`, `ServidorApi` |
| Cabeceras: `Content-Security-Policy` (scripts solo propios), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`; sin CORS; HTML sin caché | `ServidorApi` |
| Un cliente solo ve, cancela y devuelve **sus** pedidos | `ControladorCarrito`, `ServicioPedidos.pedidoDeCliente` |
| Los hashes y sales nunca salen por la API | `Api/Mapeadores` |

Todo esto está cubierto por 21 pruebas automáticas que se mantienen en una carpeta local `pruebas/` (no se publican en el repositorio).

## Compra, pagos y pedidos

`Servicios/ServicioPedidos.finalizarCompra(carrito, estrategiaPago)`:

1. Exige un cliente registrado y revisa que el cupón siga vigente.
2. Vuelve a leer el stock **actual** y valida cada producto (existe, está activo y alcanza).
3. Cobra con `ServicioPagos` (`PagoInvalidoException` si se rechaza). Si algo falla hasta aquí, no cambia nada.
4. Convierte el carrito en `Pedido` (`PAGADO`).
5. Descuenta el stock a través de `Inventario` (que dispara las alertas) y guarda el pedido.

**Stock**: se maneja por **producto**; las variantes de talla y color comparten el stock del producto base.

**Pagos (simulados, sin pasarela real):**

| Método | Qué valida |
|---|---|
| `PagoTarjeta` | Número con algoritmo de Luhn, vencimiento vigente y CVV de 3 o 4 dígitos. Solo se guarda el número enmascarado y un código de autorización |
| `PagoTransferencia` | Referencia bancaria de 6 a 20 letras o números |
| `PagoPaypal` | Correo con formato válido |
| `PagoEfectivo` | ID escolar (empieza con `00`, de 6 a 10 dígitos) y monto recibido ≥ total; calcula el cambio. El ID queda como referencia del pago |

Los precios del catálogo se tratan como **precio final**: no se suma IVA aparte.

**Cancelar y devolver:**

- El cliente cancela un pedido `PAGADO` o `PENDIENTE`; el personal puede cancelar en cualquier estado salvo `DEVUELTO`. Cancelar repone el stock.
- Una devolución se solicita sobre un pedido `ENTREGADO` dentro de 30 días, una activa por pedido. Aprobarla reembolsa el total, repone el stock y deja el pedido en `DEVUELTO`; rechazarla exige un comentario.

## Patrones de diseño

- **Strategy**: métodos de pago (`EstrategiaPago`) y descuentos (`EstrategiaDescuento`, que `Cupon` implementa).
- **Observer**: `Inventario` notifica a los `ObservadorStock`; `NotificadorStockBajo` guarda la alerta.
- **Template Method**: `Reporte` define cómo se genera y exporta; cada tipo arma su tabla.
- **Repository**: `IRepositorio<T, ID>` con implementaciones JSON.
- **Singleton**: `ConfiguracionSistema`.
- **Estados como enum**: `EstadoPedido`, `EstadoDevolucion`, `EstadoPago`, `EstadoCarrito`, entre otros.

## Cómo compilar y ejecutar

Lo más fácil, desde la raíz del repositorio: `python3 server.py` (compila y levanta la API y la web).

A mano, desde `backend/`:

```bash
javac -d out $(find . -name "*.java")
java -cp out Api.ServidorApi        # API + web
java -cp out Main                   # modo consola
```

Hay que ejecutarlo desde `backend/` porque `data/` se lee con rutas relativas.

## Qué le falta

- **Stock por variante** y reservas (`Existencia`, `Reserva`, `MovimientoInventario`, `ServiciosInventario`): hoy las tallas comparten stock.
- **Pagos más realistas**: el efectivo queda `PAGADO` al instante aunque se pague al recoger, y no se distingue débito de crédito. Falta también un tope de pedidos en efectivo por ID escolar.
- **Facturación**, **proveedores / órdenes de compra** e **impresión / recogida**: clases sin lógica.
- **Cupones**: límite de usos y monto mínimo; las reglas `Regla*` no se usan.
- **Calidad**: validación en los setters del dominio, pruebas unitarias de Java (hoy solo hay pruebas de seguridad por HTTP), `Usuario.actualizarPerfil()` vacío, recuperar contraseña por correo.
- **Datos**: los archivos JSON se leen completos en cada operación; con mucho volumen habría que cachear o usar una base de datos.

## Equipo

Proyecto colaborativo — Santiago, Gibran, Montufar y Mariano (Universidad Anáhuac Cancún).
