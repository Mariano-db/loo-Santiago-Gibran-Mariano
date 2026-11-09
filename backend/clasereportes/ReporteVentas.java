package clasereportes;

import Ventas.EstadoPedido;
import Ventas.Pedido;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Ventas del periodo: un renglon por pedido y totales (los cancelados y devueltos no cuentan como venta). */
public class ReporteVentas extends Reporte {

    private List<Pedido> pedidos = new ArrayList<>();

    public ReporteVentas() {
        this.titulo = "Reporte de ventas";
    }

    @Override
    protected TablaReporte construir() {
        TablaReporte tabla = new TablaReporte(titulo, descripcionPeriodo(),
                List.of("Pedido", "Fecha", "Cliente", "Metodo de pago", "Estado", "Subtotal", "Descuento", "Total"));

        double ventas = 0;
        double descuentos = 0;
        int validos = 0;
        int cancelados = 0;
        int devueltos = 0;
        Map<String, Double> porMetodo = new LinkedHashMap<>();

        for (Pedido pedido : pedidos) {
            if (!dentroDelPeriodo(pedido.getFecha())) {
                continue;
            }
            boolean cuenta = pedido.getEstado() != EstadoPedido.CANCELADO && pedido.getEstado() != EstadoPedido.DEVUELTO;
            tabla.agregarFila(
                    pedido.getId(),
                    pedido.getFecha() == null ? "" : pedido.getFecha().toLocalDate().toString(),
                    pedido.getCliente() == null ? "" : pedido.getCliente().getNombre(),
                    pedido.getMetodoPago(),
                    pedido.getEstado() == null ? "" : pedido.getEstado().name(),
                    pedido.getTotal() + pedido.getDescuento(),
                    pedido.getDescuento(),
                    pedido.getTotal());
            if (cuenta) {
                validos++;
                ventas += pedido.getTotal();
                descuentos += pedido.getDescuento();
                porMetodo.merge(pedido.getMetodoPago() == null ? "N/D" : pedido.getMetodoPago(), pedido.getTotal(), Double::sum);
            } else if (pedido.getEstado() == EstadoPedido.CANCELADO) {
                cancelados++;
            } else {
                devueltos++;
            }
        }

        tabla.resumen("Pedidos con venta", validos);
        tabla.resumen("Ventas totales", ventas);
        tabla.resumen("Descuentos aplicados", descuentos);
        tabla.resumen("Ticket promedio", validos == 0 ? 0.0 : ventas / validos);
        tabla.resumen("Pedidos cancelados", cancelados);
        tabla.resumen("Pedidos devueltos", devueltos);
        porMetodo.forEach((metodo, monto) -> tabla.resumen("Ventas por " + metodo, monto));
        return tabla;
    }

    public List<Pedido> getPedidos() {
        return pedidos;
    }

    public void setPedidos(List<Pedido> pedidos) {
        this.pedidos = pedidos;
    }
}
