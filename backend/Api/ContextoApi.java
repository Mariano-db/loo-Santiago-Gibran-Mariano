package Api;

import Inventario.Inventario;
import Inventario.NotificadorStockBajo;
import Servicios.RepositorioAlertaStockJson;
import Servicios.RepositorioCategoriaJson;
import Servicios.RepositorioCuponJson;
import Servicios.RepositorioDevolucionJson;
import Servicios.RepositorioPedidoJson;
import Servicios.RepositorioProductoJson;
import Servicios.RepositorioUsuarioJson;
import Servicios.ServicioClientes;
import Servicios.ServicioDevoluciones;
import Servicios.ServicioPagos;
import Servicios.ServicioPedidos;

public class ContextoApi {

    public final RepositorioCategoriaJson categorias;
    public final RepositorioProductoJson productos;
    public final RepositorioUsuarioJson usuarios;
    public final RepositorioCuponJson cupones;
    public final RepositorioPedidoJson pedidos;
    public final RepositorioAlertaStockJson alertas;
    public final RepositorioDevolucionJson devoluciones;
    public final Inventario inventario = new Inventario();
    public final ServicioDevoluciones servicioDevoluciones;
    public final ServicioClientes servicioClientes;
    public final ServicioPedidos servicioPedidos;
    public final GestorSesiones sesiones = new GestorSesiones();
    /** 5 fallos por cuenta y direccion en 10 minutos bloquean 5 minutos. */
    public final LimitadorIntentos intentosPorCuenta =
            new LimitadorIntentos(5, java.time.Duration.ofMinutes(10), java.time.Duration.ofMinutes(5));
    /** 30 fallos desde una misma direccion en 10 minutos bloquean 10 minutos. */
    public final LimitadorIntentos intentosPorDireccion =
            new LimitadorIntentos(30, java.time.Duration.ofMinutes(10), java.time.Duration.ofMinutes(10));

    public ContextoApi(String directorioDatos) {
        String base = directorioDatos.endsWith("/") ? directorioDatos : directorioDatos + "/";
        this.categorias = new RepositorioCategoriaJson(base + "categorias.json");
        this.productos = new RepositorioProductoJson(base + "productos.json", categorias);
        this.usuarios = new RepositorioUsuarioJson(base + "usuarios.json");
        this.cupones = new RepositorioCuponJson(base + "cupones.json");
        this.pedidos = new RepositorioPedidoJson(base + "pedidos.json");
        this.alertas = new RepositorioAlertaStockJson(base + "alertas.json");
        this.devoluciones = new RepositorioDevolucionJson(base + "devoluciones.json");
        this.inventario.agregarObservador(new NotificadorStockBajo(alertas));
        this.servicioClientes = new ServicioClientes(usuarios);
        this.servicioPedidos = new ServicioPedidos(productos, pedidos, new ServicioPagos(), inventario);
        this.servicioDevoluciones = new ServicioDevoluciones(devoluciones, servicioPedidos);
    }
}
