# A-Store

Tienda en línea de merch de la **Universidad Anáhuac Cancún**. Proyecto escolar para la materia de Lenguaje Orientado a Objetos (LOO).

Backend en **Java puro** (sin librerías), frontend en **HTML, CSS y JavaScript plano**, datos en archivos JSON y un solo comando para levantarlo todo.

## Inicio rápido

Requiere **Java (JDK 17 o superior)** y **Python 3**.

```bash
python3 server.py
```

Abre `http://127.0.0.1:8080/`. Para detenerlo: `Ctrl+C`. Opciones: `--port 9000`, `--host 0.0.0.0` (abrirlo a la red), `--data <carpeta>`.

La primera vez no hay cuentas de administrador: crea la primera con la consola (`cd backend && javac -d out $(find . -name "*.java") && java -cp out Main`), que lo pide al arrancar si `backend/data/usuarios.json` está vacío; después puedes crear más desde el panel web.

## Qué incluye

| Para el cliente | Para el personal |
|---|---|
| Catálogo con búsqueda, categorías y variantes (color y talla) | Panel con resumen de ventas y alertas |
| Carrito, cupones y pago (tarjeta, transferencia, PayPal, efectivo con ID escolar) | Productos: alta, edición, stock, precio y fotos |
| Mis pedidos con seguimiento, cancelación y devoluciones | Pedidos y devoluciones: cambiar estado, aprobar o rechazar |
| Modo invitado: solo ver el catálogo | Alertas de stock bajo y cupones |
| | Reportes (ventas, productos, inventario, clientes) en pantalla, CSV o impresión |
| | Gestión de usuarios y roles (cliente, vendedor, administrador) |

## Estructura del repositorio

```
.
├── server.py     Lanzador: compila y levanta el servidor con un solo comando
├── backend/      Java: lógica de negocio, persistencia en JSON y API HTTP
├── frontend/     Web: HTML, CSS y JavaScript plano
└── README.md
```

| Carpeta | Documentación |
|---|---|
| [`backend/`](backend/) | [backend/README.md](backend/README.md) · [backend/API.md](backend/API.md) (todos los endpoints) |
| [`frontend/`](frontend/) | [frontend/README.md](frontend/README.md) |

## Seguridad en breve

- Contraseñas con **PBKDF2** (con migración automática desde el hash anterior) y **límite de intentos** de login.
- **Permisos validados en el servidor** en cada endpoint; los clientes solo ven y modifican sus propios pedidos.
- El servidor **no entrega** las páginas protegidas sin sesión válida, y el panel de administración exige una cuenta con permisos.
- Cabeceras `Content-Security-Policy`, `X-Frame-Options` y `nosniff`; sesiones que caducan; cookie `HttpOnly` y `SameSite=Strict`.
- 21 pruebas automáticas (locales) cubren rutas protegidas, permisos, cookies, cabeceras, fuerza bruta y migración de hashes.

Detalle completo en [backend/README.md](backend/README.md#seguridad).

## Pruebas

El autor mantiene 21 pruebas automáticas de seguridad (Python, solo librería estándar) en una carpeta local `pruebas/` que **no se publica** en el repositorio. Levantan su propio servidor con una copia de los datos, revisan rutas protegidas, permisos, cookies, cabeceras, fuerza bruta y migración de hashes, y lo apagan.

## Cuentas de prueba

`backend/credenciales-prueba.md` (ignorado por git) lista las cuentas de comprador y administrador creadas para pruebas manuales. Cambia esas contraseñas antes de mostrar el proyecto.

## Hoja de ruta

Hecho: reorganización en `backend/` y `frontend/`, pedidos persistidos, stock real, cupones, pago simulado, API HTTP, tienda, carrito, pago, mis pedidos, panel de administrador, gestión de usuarios, cancelaciones, devoluciones, alertas de stock, reportes, página 404, esqueletos de carga, transiciones entre páginas y endurecimiento de seguridad.

Pendiente (ver [backend/README.md](backend/README.md#qué-le-falta)): fotos de productos, stock por variante, tope de pagos en efectivo por ID escolar, facturación y recuperación de contraseña.

## Equipo

Proyecto colaborativo — Santiago, Gibran, Montufar y Mariano (Universidad Anáhuac Cancún).
