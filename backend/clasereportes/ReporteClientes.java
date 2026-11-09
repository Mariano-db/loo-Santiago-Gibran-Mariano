package clasereportes;

import Ventas.EstadoPedido;
import Ventas.Pedido;
import claseseguridad.Cliente;
import claseseguridad.TipoCliente;
import claseseguridad.Usuario;

import java.util.ArrayList;
import java.util.List;

/** Compras por cliente registrado en el periodo. */
public class ReporteClientes extends Reporte {

    private List<Usuario> usuarios = new ArrayList<>();
    private List<Pedido> pedidos = new ArrayList<>();

    public ReporteClientes() {
        this.titulo = "Reporte de clientes";
    }

    @Override
    protected TablaReporte construir() {
        TablaReporte tabla = new TablaReporte(titulo, descripcionPeriodo(),
                List.of("Cliente", "Correo", "Pedidos", "Total gastado", "Ultima compra", "Cuenta"));
        int conCompras = 0;
        int clientes = 0;
        double total = 0;

        for (Usuario usuario : usuarios) {
            if (!(usuario instanceof Cliente) || ((Cliente) usuario).getTipo() != TipoCliente.REGISTRADO) {
                continue;
            }
            clientes++;
            int cantidad = 0;
            double gastado = 0;
            java.time.LocalDateTime ultima = null;
            for (Pedido pedido : pedidos) {
                if (pedido.getCliente() == null || pedido.getCliente().getId() != usuario.getId()
                        || !dentroDelPeriodo(pedido.getFecha())
                        || pedido.getEstado() == EstadoPedido.CANCELADO || pedido.getEstado() == EstadoPedido.DEVUELTO) {
                    continue;
                }
                cantidad++;
                gastado += pedido.getTotal();
                if (pedido.getFecha() != null && (ultima == null || pedido.getFecha().isAfter(ultima))) {
                    ultima = pedido.getFecha();
                }
            }
            if (cantidad > 0) {
                conCompras++;
            }
            total += gastado;
            tabla.agregarFila(usuario.getNombre(), usuario.getEmail(), cantidad, gastado,
                    ultima == null ? "" : ultima.toLocalDate().toString(), usuario.isActivo() ? "Activa" : "Inactiva");
        }

        tabla.resumen("Clientes registrados", clientes);
        tabla.resumen("Clientes con compras", conCompras);
        tabla.resumen("Total vendido a clientes", total);
        return tabla;
    }

    public List<Usuario> getUsuarios() {
        return usuarios;
    }

    public void setUsuarios(List<Usuario> usuarios) {
        this.usuarios = usuarios;
    }

    public List<Pedido> getPedidos() {
        return pedidos;
    }

    public void setPedidos(List<Pedido> pedidos) {
        this.pedidos = pedidos;
    }
}
