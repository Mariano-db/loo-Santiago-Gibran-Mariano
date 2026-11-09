package clasereportes;

import Catalogo.Producto;
import Ventas.Pedido;
import claseseguridad.Usuario;

import java.time.LocalDate;
import java.util.List;

/** Fabrica de reportes: arma cada tipo con los datos y el periodo indicados. */
public class GeneradorReportes {

    public GeneradorReportes() {
    }

    public Reporte crearReporteVentas(List<Pedido> pedidos, LocalDate desde, LocalDate hasta) {
        ReporteVentas reporte = new ReporteVentas();
        reporte.setPedidos(pedidos);
        reporte.setFechaInicio(desde);
        reporte.setFechaFin(hasta);
        return reporte;
    }

    public Reporte crearReporteProductos(List<Pedido> pedidos, LocalDate desde, LocalDate hasta) {
        ReporteProductos reporte = new ReporteProductos();
        reporte.setPedidos(pedidos);
        reporte.setFechaInicio(desde);
        reporte.setFechaFin(hasta);
        return reporte;
    }

    public Reporte crearReporteInventario(List<Producto> catalogo) {
        ReporteInventario reporte = new ReporteInventario();
        reporte.setCatalogo(catalogo);
        return reporte;
    }

    public Reporte crearReporteClientes(List<Usuario> usuarios, List<Pedido> pedidos, LocalDate desde, LocalDate hasta) {
        ReporteClientes reporte = new ReporteClientes();
        reporte.setUsuarios(usuarios);
        reporte.setPedidos(pedidos);
        reporte.setFechaInicio(desde);
        reporte.setFechaFin(hasta);
        return reporte;
    }

    public Reporte crear(TipoReporte tipo, List<Pedido> pedidos, List<Producto> catalogo, List<Usuario> usuarios,
                         LocalDate desde, LocalDate hasta) {
        switch (tipo) {
            case VENTAS:
                return crearReporteVentas(pedidos, desde, hasta);
            case PRODUCTOS:
                return crearReporteProductos(pedidos, desde, hasta);
            case INVENTARIO:
                return crearReporteInventario(catalogo);
            case CLIENTES:
                return crearReporteClientes(usuarios, pedidos, desde, hasta);
            default:
                throw new IllegalArgumentException("Tipo de reporte desconocido: " + tipo);
        }
    }
}
