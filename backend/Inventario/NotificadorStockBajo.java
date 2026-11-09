package Inventario;

import Catalogo.Producto;
import Servicios.RepositorioAlertaStockJson;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Observador concreto: registra una alerta persistente cuando un producto baja del minimo. */
public class NotificadorStockBajo implements ObservadorStock {

    private final RepositorioAlertaStockJson repositorio;
    private List<String> alertas = new ArrayList<>();

    public NotificadorStockBajo() {
        this(null);
    }

    public NotificadorStockBajo(RepositorioAlertaStockJson repositorio) {
        this.repositorio = repositorio;
    }

    @Override
    public void notificarStockBajo(Producto producto, int stockActual) {
        String mensaje = stockActual <= 0
                ? producto.getNombre() + " se agoto"
                : producto.getNombre() + " tiene poco stock (" + stockActual + ")";
        alertas.add(mensaje);
        System.out.println("[ALERTA DE STOCK] " + mensaje);

        if (repositorio == null) {
            return;
        }
        AlertaStock alerta = repositorio.buscarPendientePorProducto(producto.getId()).orElseGet(AlertaStock::new);
        alerta.setProductoId(producto.getId());
        alerta.setProductoNombre(producto.getNombre());
        alerta.setSku(producto.getSku());
        alerta.setStock(stockActual);
        alerta.setFecha(LocalDateTime.now());
        alerta.setAtendida(false);
        repositorio.guardar(alerta);
    }

    public List<String> getAlertas() {
        return alertas;
    }

    public void setAlertas(List<String> alertas) {
        this.alertas = alertas;
    }
}
