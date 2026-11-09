package Servicios;

import Ventas.Devolucion;
import Ventas.EstadoDevolucion;
import Ventas.EstadoPedido;
import Ventas.Pedido;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

/** Reglas de las devoluciones: quien puede pedirlas, cuando, y que pasa al aprobarlas. */
public class ServicioDevoluciones {

    /** Dias, contados desde la fecha del pedido, durante los que se acepta una devolucion. */
    public static final int PLAZO_DIAS = 30;

    private final RepositorioDevolucionJson repositorioDevoluciones;
    private final ServicioPedidos servicioPedidos;

    public ServicioDevoluciones(RepositorioDevolucionJson repositorioDevoluciones, ServicioPedidos servicioPedidos) {
        this.repositorioDevoluciones = repositorioDevoluciones;
        this.servicioPedidos = servicioPedidos;
    }

    /** Motivo por el que un pedido no se puede devolver, o null si si se puede. */
    public String motivoNoDevolvible(Pedido pedido) {
        if (pedido.getEstado() != EstadoPedido.ENTREGADO) {
            return "Solo se pueden devolver pedidos entregados";
        }
        if (pedido.getFecha() != null
                && Duration.between(pedido.getFecha(), LocalDateTime.now()).toDays() > PLAZO_DIAS) {
            return "Ya paso el plazo de " + PLAZO_DIAS + " dias para devolver este pedido";
        }
        if (repositorioDevoluciones.buscarActivaPorPedido(pedido.getId()).isPresent()) {
            return "Este pedido ya tiene una devolucion solicitada o aprobada";
        }
        return null;
    }

    public Devolucion solicitar(Pedido pedido, long clienteId, String motivo) {
        String razon = motivoNoDevolvible(pedido);
        if (razon != null) {
            throw new IllegalStateException(razon);
        }
        if (motivo == null || motivo.trim().length() < 5) {
            throw new IllegalArgumentException("Cuentanos el motivo de la devolucion (al menos 5 caracteres)");
        }
        Devolucion devolucion = new Devolucion();
        devolucion.setPedidoId(pedido.getId());
        devolucion.setClienteId(clienteId);
        devolucion.setClienteNombre(pedido.getCliente() == null ? null : pedido.getCliente().getNombre());
        devolucion.setMotivo(motivo.trim());
        devolucion.setFecha(LocalDateTime.now());
        devolucion.setEstado(EstadoDevolucion.SOLICITADA);
        repositorioDevoluciones.guardar(devolucion);
        return devolucion;
    }

    /** Aprobar regresa las piezas al inventario, reembolsa el total y marca el pedido como devuelto. */
    public Devolucion resolver(Devolucion devolucion, boolean aprobar, String comentario, Pedido pedido) {
        if (devolucion.estaResuelta()) {
            throw new IllegalStateException("Esta devolucion ya fue resuelta");
        }
        devolucion.setComentarioAdministrador(comentario == null ? "" : comentario.trim());
        devolucion.setFechaResolucion(LocalDateTime.now());
        if (aprobar) {
            servicioPedidos.reponerStock(pedido);
            pedido.setEstado(EstadoPedido.DEVUELTO);
            servicioPedidos.guardarPedido(pedido);
            devolucion.setEstado(EstadoDevolucion.APROBADA);
            devolucion.setMontoReembolsado(pedido.getTotal());
        } else {
            devolucion.setEstado(EstadoDevolucion.RECHAZADA);
        }
        repositorioDevoluciones.guardar(devolucion);
        return devolucion;
    }

    public List<Devolucion> deCliente(long clienteId) {
        return repositorioDevoluciones.listarPorCliente(clienteId);
    }

    public List<Devolucion> todas() {
        return repositorioDevoluciones.listarTodos();
    }

    public java.util.Optional<Devolucion> buscar(long id) {
        return repositorioDevoluciones.buscarPorId(id);
    }
}
