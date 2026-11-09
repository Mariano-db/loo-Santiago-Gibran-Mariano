package Servicios;

import Catalogo.Producto;
import Exepciones.AccesoDenegadoException;
import Exepciones.CarritoVacioException;
import Exepciones.PagoInvalidoException;
import Exepciones.StockInsuficienteException;
import Inventario.Inventario;
import Ventas.DetallePedido;
import Ventas.EstadoPedido;
import Ventas.Pedido;
import clasecarrostotal.CarritoCompra;
import clasecarrostotal.ItemCarrito;
import clasepagos.EstrategiaPago;
import clasepagos.PagoEfectivo;
import clasepagos.PagoPaypal;
import clasepagos.PagoTarjeta;
import clasepagos.PagoTransferencia;
import claseseguridad.Cliente;
import claseseguridad.TipoCliente;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public class ServicioPedidos {

    private final RepositorioProductoJson repositorioProductos;
    private final RepositorioPedidoJson repositorioPedidos;
    private final IServiciosPagos servicioPagos;
    private final Inventario inventario;

    public ServicioPedidos(RepositorioProductoJson repositorioProductos,
                           RepositorioPedidoJson repositorioPedidos,
                           IServiciosPagos servicioPagos) {
        this(repositorioProductos, repositorioPedidos, servicioPagos, new Inventario());
    }

    public ServicioPedidos(RepositorioProductoJson repositorioProductos,
                           RepositorioPedidoJson repositorioPedidos,
                           IServiciosPagos servicioPagos,
                           Inventario inventario) {
        this.repositorioProductos = repositorioProductos;
        this.repositorioPedidos = repositorioPedidos;
        this.servicioPagos = servicioPagos;
        this.inventario = inventario;
    }

    /**
     * Valida stock y cupon, cobra, descuenta el inventario y guarda el pedido.
     * Si algo falla antes del cobro, no cambia nada.
     */
    public Pedido finalizarCompra(CarritoCompra carrito, EstrategiaPago estrategiaPago)
            throws CarritoVacioException, StockInsuficienteException, PagoInvalidoException {
        Cliente cliente = carrito.getCliente();
        if (cliente == null || cliente.getTipo() != TipoCliente.REGISTRADO) {
            throw new AccesoDenegadoException("Crea una cuenta o inicia sesion para comprar");
        }
        carrito.validarNoVacio();

        if (carrito.getCupon() != null && !carrito.getCupon().esValido()) {
            carrito.quitarCupon();
            throw new IllegalArgumentException("El cupon ya no es valido y se quito del carrito");
        }

        Map<Long, Integer> cantidadPorProducto = cantidadesPorProducto(carrito);
        validarStockActual(cantidadPorProducto);

        servicioPagos.procesarPago(estrategiaPago, carrito.totalConDescuento());

        Pedido pedido = carrito.convertirAPedido();
        pedido.setEstado(EstadoPedido.PAGADO);
        pedido.setMetodoPago(estrategiaPago.tipo());
        pedido.setReferenciaPago(referenciaDePago(estrategiaPago));

        descontarStock(cantidadPorProducto);
        repositorioPedidos.guardar(pedido);
        return pedido;
    }

    public List<Pedido> pedidosDeCliente(long clienteId) {
        return repositorioPedidos.listarPorCliente(clienteId);
    }

    /** Pedido de un cliente, solo si le pertenece. */
    public Optional<Pedido> pedidoDeCliente(long pedidoId, long clienteId) {
        return repositorioPedidos.buscarPorId(pedidoId)
                .filter(p -> p.getCliente() != null && p.getCliente().getId() == clienteId);
    }

    /** Cancela el pedido y regresa sus productos al inventario. */
    public Pedido cancelar(Pedido pedido) {
        if (pedido.getEstado() == EstadoPedido.CANCELADO || pedido.getEstado() == EstadoPedido.DEVUELTO) {
            throw new IllegalStateException("El pedido ya esta " + pedido.getEstado().name().toLowerCase());
        }
        reponerStock(pedido);
        pedido.setEstado(EstadoPedido.CANCELADO);
        repositorioPedidos.guardar(pedido);
        return pedido;
    }

    /** Regresa al inventario las piezas de un pedido (cancelacion o devolucion aprobada). */
    public void reponerStock(Pedido pedido) {
        for (DetallePedido detalle : pedido.getDetalles()) {
            if (detalle.getProducto() == null || detalle.getProducto().getId() == null) {
                continue;
            }
            repositorioProductos.buscarPorId(detalle.getProducto().getId()).ifPresent(producto -> {
                inventario.incrementarStock(producto, detalle.getCantidad());
                repositorioProductos.guardar(producto);
            });
        }
    }

    public void guardarPedido(Pedido pedido) {
        repositorioPedidos.guardar(pedido);
    }

    private Map<Long, Integer> cantidadesPorProducto(CarritoCompra carrito) {
        Map<Long, Integer> cantidades = new LinkedHashMap<>();
        for (ItemCarrito item : carrito.getItems()) {
            cantidades.merge(item.getProducto().getId(), item.getCantidad(), Integer::sum);
        }
        return cantidades;
    }

    private void validarStockActual(Map<Long, Integer> cantidadPorProducto) throws StockInsuficienteException {
        for (Map.Entry<Long, Integer> entrada : cantidadPorProducto.entrySet()) {
            Producto actual = repositorioProductos.buscarPorId(entrada.getKey())
                    .orElseThrow(() -> new StockInsuficienteException("Un producto del carrito ya no existe en el catalogo"));
            if (!actual.isActivo()) {
                throw new StockInsuficienteException(actual.getNombre() + " ya no esta disponible");
            }
            if (entrada.getValue() > actual.getStock()) {
                throw new StockInsuficienteException("Solo hay " + actual.getStock() + " unidades de " + actual.getNombre());
            }
        }
    }

    private void descontarStock(Map<Long, Integer> cantidadPorProducto) {
        for (Map.Entry<Long, Integer> entrada : cantidadPorProducto.entrySet()) {
            repositorioProductos.buscarPorId(entrada.getKey()).ifPresent(producto -> {
                inventario.reducirStock(producto, entrada.getValue());
                repositorioProductos.guardar(producto);
            });
        }
    }

    private String referenciaDePago(EstrategiaPago estrategia) {
        if (estrategia instanceof PagoTarjeta) {
            PagoTarjeta tarjeta = (PagoTarjeta) estrategia;
            return tarjeta.getCodigoAutorizacion() + " (" + tarjeta.getNumeroTarjetaEnmascarado() + ")";
        }
        if (estrategia instanceof PagoTransferencia) {
            return ((PagoTransferencia) estrategia).getReferenciaBancaria();
        }
        if (estrategia instanceof PagoPaypal) {
            return ((PagoPaypal) estrategia).getCuentaPaypal();
        }
        if (estrategia instanceof PagoEfectivo) {
            return "ID escolar " + ((PagoEfectivo) estrategia).getIdEscolar();
        }
        return null;
    }
}
