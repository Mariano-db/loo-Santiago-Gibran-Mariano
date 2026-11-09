package Api;

import Catalogo.Categoria;
import Catalogo.EstadoProducto;
import Catalogo.Producto;
import Catalogo.VarianteProducto;
import Inventario.AlertaStock;
import Ventas.Devolucion;
import Ventas.EstadoPedido;
import Ventas.Pedido;
import clasedescuentos.Cupon;
import clasedescuentos.TipoDescuento;
import claseseguridad.Permiso;
import claseseguridad.Usuario;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class ControladorAdmin {

    private final ContextoApi contexto;

    public ControladorAdmin(ContextoApi contexto) {
        this.contexto = contexto;
    }

    // ---------- Productos ----------

    public Respuesta listarProductos(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_PRODUCTOS);
        List<Object> resultado = new ArrayList<>();
        for (Producto producto : contexto.productos.listarTodos()) {
            resultado.add(Mapeadores.producto(producto, true));
        }
        return Respuesta.ok(resultado);
    }

    public Respuesta verProducto(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_PRODUCTOS);
        return Respuesta.ok(Mapeadores.producto(productoPorId(peticion.idRuta("id")), true));
    }

    public Respuesta crearProducto(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_PRODUCTOS);

        Producto producto = new Producto();
        producto.setTasaImpuesto(0.16);
        producto.setMarca("Anahuac");
        producto.setImagen("");
        producto.setDimensiones("");
        producto.setDescripcion("");
        producto.setCapacidad("");
        producto.setEstado(EstadoProducto.ACTIVO);
        producto.setActivo(true);
        for (String obligatorio : new String[] {"nombre", "sku", "precio", "stock", "categoriaId"}) {
            if (!peticion.tiene(obligatorio) && !(obligatorio.equals("precio") && peticion.tiene("precioUnitario"))) {
                throw new ApiException(400, "El campo '" + obligatorio + "' es obligatorio");
            }
        }
        aplicarCampos(producto, peticion);
        producto.setPrecioBase(producto.getPrecioUnitario());
        contexto.productos.guardar(producto);
        return Respuesta.creado(Mapeadores.producto(producto, true));
    }

    public Respuesta editarProducto(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_PRODUCTOS);
        Producto producto = productoPorId(peticion.idRuta("id"));
        aplicarCampos(producto, peticion);
        contexto.productos.guardar(producto);
        return Respuesta.ok(Mapeadores.producto(producto, true));
    }

    public Respuesta eliminarProducto(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_PRODUCTOS);
        Producto producto = productoPorId(peticion.idRuta("id"));
        contexto.productos.eliminar(producto.getId());
        return Respuesta.ok(Mapeadores.mensaje("eliminado", producto.getId()));
    }

    private void aplicarCampos(Producto producto, Peticion peticion) {
        if (peticion.tiene("nombre")) {
            producto.setNombre(peticion.textoObligatorio("nombre"));
        }
        if (peticion.tiene("sku")) {
            String sku = peticion.textoObligatorio("sku").toUpperCase();
            for (Producto otro : contexto.productos.listarTodos()) {
                boolean mismo = producto.getId() != null && producto.getId().equals(otro.getId());
                if (!mismo && sku.equalsIgnoreCase(otro.getSku())) {
                    throw new ApiException(409, "Ya existe un producto con el SKU " + sku);
                }
            }
            producto.setSku(sku);
        }
        if (peticion.tiene("descripcion")) {
            producto.setDescripcion(peticion.texto("descripcion"));
        }
        String clavePrecio = peticion.tiene("precio") ? "precio" : "precioUnitario";
        if (peticion.tiene(clavePrecio)) {
            double precio = peticion.numeroObligatorio(clavePrecio);
            if (precio < 0) {
                throw new ApiException(400, "El precio no puede ser negativo");
            }
            producto.cambiarPrecio(precio);
        }
        if (peticion.tiene("stock")) {
            int stock = peticion.enteroObligatorio("stock");
            if (stock < 0) {
                throw new ApiException(400, "El stock no puede ser negativo");
            }
            producto.actualizarStock(stock);
        }
        if (peticion.tiene("categoriaId")) {
            long categoriaId = peticion.largo("categoriaId");
            Categoria categoria = contexto.categorias.buscarPorId(categoriaId)
                    .orElseThrow(() -> new ApiException(400, "No existe la categoria " + categoriaId));
            producto.setCategoria(categoria);
        }
        if (peticion.tiene("capacidad")) {
            producto.setCapacidad(peticion.texto("capacidad"));
        }
        if (peticion.tiene("dimensiones")) {
            producto.setDimensiones(peticion.texto("dimensiones"));
        }
        if (peticion.tiene("marca")) {
            producto.setMarca(peticion.texto("marca"));
        }
        if (peticion.tiene("imagen")) {
            producto.setImagen(peticion.texto("imagen"));
        }
        if (peticion.tiene("activo")) {
            boolean activo = peticion.booleano("activo");
            producto.setActivo(activo);
            if (activo && producto.getEstado() == EstadoProducto.INACTIVO) {
                producto.setEstado(EstadoProducto.ACTIVO);
            } else if (!activo && producto.getEstado() == EstadoProducto.ACTIVO) {
                producto.setEstado(EstadoProducto.INACTIVO);
            }
        }
        List<Map<String, Object>> variantes = peticion.listaDeObjetos("variantes");
        if (variantes != null) {
            producto.setVariantes(construirVariantes(producto, variantes));
        }
    }

    private List<VarianteProducto> construirVariantes(Producto producto, List<Map<String, Object>> entradas) {
        long siguienteId = 0;
        for (Producto otro : contexto.productos.listarTodos()) {
            for (VarianteProducto variante : otro.getVariantes()) {
                if (variante.getId() != null) {
                    siguienteId = Math.max(siguienteId, variante.getId());
                }
            }
        }
        siguienteId++;

        List<VarianteProducto> resultado = new ArrayList<>();
        for (Map<String, Object> entrada : entradas) {
            String sku = textoDe(entrada, "sku");
            if (sku == null || sku.isEmpty()) {
                throw new ApiException(400, "Cada variante necesita un 'sku'");
            }
            VarianteProducto variante = new VarianteProducto();
            Object id = entrada.get("id");
            if (id instanceof Number && existeVariante(producto, ((Number) id).longValue())) {
                variante.setId(((Number) id).longValue());
                for (VarianteProducto anterior : producto.getVariantes()) {
                    if (anterior.getId() != null && anterior.getId() == variante.getId()) {
                        variante.setImagen(anterior.getImagen());
                    }
                }
            } else {
                variante.setId(siguienteId++);
            }
            variante.setSku(sku.toUpperCase());
            variante.setColor(textoDe(entrada, "color"));
            variante.setTalla(textoDe(entrada, "talla"));
            variante.setModelo(textoDe(entrada, "modelo"));
            if (entrada.containsKey("imagen")) {
                String imagen = textoDe(entrada, "imagen");
                variante.setImagen(imagen == null || imagen.isEmpty() ? null : imagen);
            }
            Object precio = entrada.get("precioVenta");
            if (precio != null && !(precio instanceof Number)) {
                throw new ApiException(400, "'precioVenta' de la variante debe ser un numero");
            }
            double precioVenta = precio == null ? producto.getPrecioUnitario() : ((Number) precio).doubleValue();
            if (precioVenta < 0) {
                throw new ApiException(400, "El precio de la variante no puede ser negativo");
            }
            variante.setPrecioVenta(precioVenta);
            variante.setEstado(EstadoProducto.ACTIVO);
            resultado.add(variante);
        }
        return resultado;
    }

    private boolean existeVariante(Producto producto, long id) {
        for (VarianteProducto variante : producto.getVariantes()) {
            if (variante.getId() != null && variante.getId() == id) {
                return true;
            }
        }
        return false;
    }

    private String textoDe(Map<String, Object> mapa, String clave) {
        Object valor = mapa.get(clave);
        if (valor == null) {
            return null;
        }
        if (!(valor instanceof String)) {
            throw new ApiException(400, "El campo '" + clave + "' de la variante debe ser texto");
        }
        return ((String) valor).trim();
    }

    private Producto productoPorId(long id) {
        return contexto.productos.buscarPorId(id)
                .orElseThrow(() -> new ApiException(404, "No existe el producto " + id));
    }

    // ---------- Cupones ----------

    public Respuesta listarCupones(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_CUPONES);
        List<Object> resultado = new ArrayList<>();
        for (Cupon cupon : contexto.cupones.listarTodos()) {
            resultado.add(Mapeadores.cupon(cupon));
        }
        return Respuesta.ok(resultado);
    }

    public Respuesta crearCupon(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_CUPONES);
        Cupon cupon = new Cupon();
        cupon.setActivo(true);
        for (String obligatorio : new String[] {"codigo", "tipoDescuento", "valor", "fechaInicio", "fechaFin"}) {
            if (!peticion.tiene(obligatorio)) {
                throw new ApiException(400, "El campo '" + obligatorio + "' es obligatorio");
            }
        }
        aplicarCamposCupon(cupon, peticion);
        contexto.cupones.guardar(cupon);
        return Respuesta.creado(Mapeadores.cupon(cupon));
    }

    public Respuesta editarCupon(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_CUPONES);
        Cupon cupon = cuponPorId(peticion.idRuta("id"));
        aplicarCamposCupon(cupon, peticion);
        contexto.cupones.guardar(cupon);
        return Respuesta.ok(Mapeadores.cupon(cupon));
    }

    public Respuesta eliminarCupon(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_CUPONES);
        Cupon cupon = cuponPorId(peticion.idRuta("id"));
        contexto.cupones.eliminar(cupon.getId());
        return Respuesta.ok(Mapeadores.mensaje("eliminado", cupon.getId()));
    }

    private void aplicarCamposCupon(Cupon cupon, Peticion peticion) {
        if (peticion.tiene("codigo")) {
            String codigo = peticion.textoObligatorio("codigo").toUpperCase();
            for (Cupon otro : contexto.cupones.listarTodos()) {
                boolean mismo = cupon.getId() != null && cupon.getId().equals(otro.getId());
                if (!mismo && codigo.equalsIgnoreCase(otro.getCodigo())) {
                    throw new ApiException(409, "Ya existe un cupon con el codigo " + codigo);
                }
            }
            cupon.setCodigo(codigo);
        }
        if (peticion.tiene("tipoDescuento")) {
            String tipo = peticion.textoObligatorio("tipoDescuento").toUpperCase();
            try {
                cupon.setTipoDescuento(TipoDescuento.valueOf(tipo));
            } catch (IllegalArgumentException e) {
                throw new ApiException(400, "tipoDescuento invalido (usa PORCENTAJE o MONTO_FIJO)");
            }
        }
        if (peticion.tiene("valor")) {
            cupon.setValor(peticion.numeroObligatorio("valor"));
        }
        if (cupon.getValor() <= 0
                || (cupon.getTipoDescuento() == TipoDescuento.PORCENTAJE && cupon.getValor() > 100)) {
            throw new ApiException(400, "Valor de descuento invalido");
        }
        if (peticion.tiene("fechaInicio")) {
            cupon.setFechaInicio(fecha(peticion, "fechaInicio"));
        }
        if (peticion.tiene("fechaFin")) {
            cupon.setFechaFin(fecha(peticion, "fechaFin"));
        }
        if (cupon.getFechaInicio() != null && cupon.getFechaFin() != null
                && cupon.getFechaFin().isBefore(cupon.getFechaInicio())) {
            throw new ApiException(400, "La fecha de fin no puede ser antes de la de inicio");
        }
        if (peticion.tiene("activo")) {
            cupon.setActivo(peticion.booleano("activo"));
        }
    }

    private LocalDate fecha(Peticion peticion, String clave) {
        try {
            return LocalDate.parse(peticion.textoObligatorio(clave));
        } catch (DateTimeParseException e) {
            throw new ApiException(400, "'" + clave + "' debe tener el formato AAAA-MM-DD");
        }
    }

    private Cupon cuponPorId(long id) {
        return contexto.cupones.buscarPorId(id)
                .orElseThrow(() -> new ApiException(404, "No existe el cupon " + id));
    }

    // ---------- Usuarios y pedidos ----------

    public Respuesta listarUsuarios(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_USUARIOS);
        List<Object> resultado = new ArrayList<>();
        for (Usuario usuario : contexto.servicioClientes.listarUsuarios()) {
            resultado.add(Mapeadores.usuario(usuario));
        }
        return Respuesta.ok(resultado);
    }

    public Respuesta listarPedidos(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.VER_VENTAS);
        List<Object> resultado = new ArrayList<>();
        for (Pedido pedido : contexto.pedidos.listarTodos()) {
            resultado.add(Mapeadores.pedido(pedido));
        }
        return Respuesta.ok(resultado);
    }

    public Respuesta cambiarEstadoPedido(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.VER_VENTAS);
        long id = peticion.idRuta("id");
        Pedido pedido = contexto.pedidos.buscarPorId(id)
                .orElseThrow(() -> new ApiException(404, "No existe el pedido " + id));
        EstadoPedido nuevo = peticion.estadoPedido("estado");

        if (nuevo == EstadoPedido.DEVUELTO || pedido.getEstado() == EstadoPedido.DEVUELTO) {
            throw new ApiException(409, "Las devoluciones se gestionan desde la seccion Devoluciones");
        }
        if (pedido.getEstado() == EstadoPedido.CANCELADO && nuevo != EstadoPedido.CANCELADO) {
            throw new ApiException(409, "Un pedido cancelado no se puede reactivar");
        }
        if (nuevo == EstadoPedido.CANCELADO) {
            if (pedido.getEstado() != EstadoPedido.CANCELADO) {
                contexto.servicioPedidos.cancelar(pedido);
            }
        } else {
            pedido.setEstado(nuevo);
            contexto.pedidos.guardar(pedido);
        }
        return Respuesta.ok(Mapeadores.pedido(pedido));
    }

    // ---------- Gestion de usuarios ----------

    public Respuesta crearUsuario(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_USUARIOS);
        try {
            Usuario creado = contexto.servicioClientes.crearCuenta(
                    peticion.textoObligatorio("rol"), peticion.texto("nombre"),
                    peticion.texto("email"), peticion.textoCrudo("password"));
            return Respuesta.creado(Mapeadores.usuario(creado));
        } catch (IllegalArgumentException e) {
            throw new ApiException(400, e.getMessage());
        }
    }

    public Respuesta editarUsuario(Peticion peticion) {
        Usuario quienEdita = peticion.usuarioConPermiso(Permiso.GESTIONAR_USUARIOS);
        long id = peticion.idRuta("id");
        Usuario objetivo = contexto.servicioClientes.buscarPorId(id)
                .orElseThrow(() -> new ApiException(404, "No existe el usuario " + id));

        try {
            if (peticion.tiene("activo")) {
                boolean activo = peticion.booleano("activo");
                if (!activo) {
                    if (quienEdita.getId() == id) {
                        throw new ApiException(409, "No puedes desactivar tu propia cuenta");
                    }
                    if (esAdministrador(objetivo) && objetivo.isActivo() && administradoresActivos() <= 1) {
                        throw new ApiException(409, "Debe quedar al menos un administrador activo");
                    }
                }
                contexto.servicioClientes.cambiarEstado(id, activo);
                if (!activo) {
                    contexto.sesiones.cerrarDeUsuario(id);
                }
            }
            if (peticion.tiene("nombre")) {
                contexto.servicioClientes.renombrar(id, peticion.texto("nombre"));
            }
            if (peticion.tiene("password")) {
                contexto.servicioClientes.restablecerPassword(id, peticion.textoCrudo("password"));
                contexto.sesiones.cerrarDeUsuario(id);
            }
        } catch (IllegalArgumentException e) {
            throw new ApiException(400, e.getMessage());
        }
        Usuario actualizado = contexto.servicioClientes.buscarPorId(id).orElse(objetivo);
        return Respuesta.ok(Mapeadores.usuario(actualizado));
    }

    private boolean esAdministrador(Usuario usuario) {
        return usuario.getRol() != null && "ADMINISTRADOR".equals(usuario.getRol().getNombre());
    }

    private long administradoresActivos() {
        return contexto.servicioClientes.listarUsuarios().stream()
                .filter(u -> esAdministrador(u) && u.isActivo()).count();
    }

    // ---------- Alertas de stock (Observer) ----------

    public Respuesta listarAlertas(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_PRODUCTOS);
        int minimo = contexto.inventario.getStockMinimo();
        List<AlertaStock> alertas = contexto.alertas.listarTodos();

        // Una alerta pendiente se cierra sola cuando el producto se repone.
        for (AlertaStock alerta : alertas) {
            if (alerta.isAtendida()) {
                continue;
            }
            Producto producto = contexto.productos.buscarPorId(alerta.getProductoId()).orElse(null);
            if (producto == null || producto.getStock() > minimo) {
                alerta.setAtendida(true);
                contexto.alertas.guardar(alerta);
            } else if (producto.getStock() != alerta.getStock()) {
                alerta.setStock(producto.getStock());
                contexto.alertas.guardar(alerta);
            }
        }

        alertas.sort(Comparator.comparing(AlertaStock::isAtendida)
                .thenComparing(AlertaStock::getFecha, Comparator.nullsLast(Comparator.reverseOrder())));
        List<Object> resultado = new ArrayList<>();
        for (AlertaStock alerta : alertas) {
            resultado.add(Mapeadores.alerta(alerta));
        }
        return Respuesta.ok(resultado);
    }

    public Respuesta atenderAlerta(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.GESTIONAR_PRODUCTOS);
        long id = peticion.idRuta("id");
        AlertaStock alerta = contexto.alertas.buscarPorId(id)
                .orElseThrow(() -> new ApiException(404, "No existe la alerta " + id));
        alerta.setAtendida(true);
        contexto.alertas.guardar(alerta);
        return Respuesta.ok(Mapeadores.alerta(alerta));
    }

    // ---------- Devoluciones ----------

    public Respuesta listarDevoluciones(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.VER_VENTAS);
        List<Devolucion> devoluciones = contexto.servicioDevoluciones.todas();
        devoluciones.sort(Comparator.comparing(Devolucion::getFecha, Comparator.nullsLast(Comparator.reverseOrder())));
        List<Object> resultado = new ArrayList<>();
        for (Devolucion devolucion : devoluciones) {
            Map<String, Object> mapa = new LinkedHashMap<>(Mapeadores.devolucion(devolucion));
            contexto.pedidos.buscarPorId(devolucion.getPedidoId())
                    .ifPresent(pedido -> mapa.put("pedido", Mapeadores.pedido(pedido)));
            resultado.add(mapa);
        }
        return Respuesta.ok(resultado);
    }

    public Respuesta resolverDevolucion(Peticion peticion) {
        peticion.usuarioConPermiso(Permiso.VER_VENTAS);
        long id = peticion.idRuta("id");
        Devolucion devolucion = contexto.servicioDevoluciones.buscar(id)
                .orElseThrow(() -> new ApiException(404, "No existe la devolucion " + id));
        String decision = peticion.textoObligatorio("estado").toUpperCase();
        if (!decision.equals("APROBADA") && !decision.equals("RECHAZADA")) {
            throw new ApiException(400, "El estado debe ser APROBADA o RECHAZADA");
        }
        String comentario = peticion.texto("comentario");
        if (decision.equals("RECHAZADA") && (comentario == null || comentario.length() < 3)) {
            throw new ApiException(400, "Explica brevemente por que se rechaza la devolucion");
        }
        Pedido pedido = contexto.pedidos.buscarPorId(devolucion.getPedidoId())
                .orElseThrow(() -> new ApiException(404, "El pedido de esta devolucion ya no existe"));
        try {
            contexto.servicioDevoluciones.resolver(devolucion, decision.equals("APROBADA"), comentario, pedido);
        } catch (IllegalStateException e) {
            throw new ApiException(409, e.getMessage());
        }
        return Respuesta.ok(Mapeadores.devolucion(devolucion));
    }
}
