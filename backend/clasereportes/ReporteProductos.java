package clasereportes;

import Ventas.DetallePedido;
import Ventas.EstadoPedido;
import Ventas.Pedido;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Productos mas vendidos del periodo, de mayor a menor ingreso. */
public class ReporteProductos extends Reporte {

    private List<Pedido> pedidos = new ArrayList<>();

    public ReporteProductos() {
        this.titulo = "Productos mas vendidos";
    }

    private static final class Acumulado {
        private String nombre;
        private String sku;
        private int unidades;
        private double ingresos;
    }

    @Override
    protected TablaReporte construir() {
        Map<Long, Acumulado> porProducto = new LinkedHashMap<>();
        for (Pedido pedido : pedidos) {
            if (!dentroDelPeriodo(pedido.getFecha())
                    || pedido.getEstado() == EstadoPedido.CANCELADO || pedido.getEstado() == EstadoPedido.DEVUELTO) {
                continue;
            }
            for (DetallePedido detalle : pedido.getDetalles()) {
                if (detalle.getProducto() == null || detalle.getProducto().getId() == null) {
                    continue;
                }
                Acumulado acumulado = porProducto.computeIfAbsent(detalle.getProducto().getId(), id -> new Acumulado());
                acumulado.nombre = detalle.getProducto().getNombre();
                acumulado.sku = detalle.getProducto().getSku();
                acumulado.unidades += detalle.getCantidad();
                acumulado.ingresos += detalle.getSubtotal();
            }
        }

        List<Acumulado> ordenados = new ArrayList<>(porProducto.values());
        ordenados.sort(Comparator.comparingDouble((Acumulado a) -> a.ingresos).reversed());

        TablaReporte tabla = new TablaReporte(titulo, descripcionPeriodo(),
                List.of("Posicion", "SKU", "Producto", "Unidades vendidas", "Ingresos"));
        int posicion = 1;
        int unidades = 0;
        double ingresos = 0;
        for (Acumulado a : ordenados) {
            tabla.agregarFila(posicion++, a.sku, a.nombre, a.unidades, a.ingresos);
            unidades += a.unidades;
            ingresos += a.ingresos;
        }
        tabla.resumen("Productos distintos vendidos", ordenados.size());
        tabla.resumen("Unidades vendidas", unidades);
        tabla.resumen("Ingresos", ingresos);
        return tabla;
    }

    public List<Pedido> getPedidos() {
        return pedidos;
    }

    public void setPedidos(List<Pedido> pedidos) {
        this.pedidos = pedidos;
    }
}
