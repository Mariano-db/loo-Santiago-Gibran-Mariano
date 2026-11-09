package Inventario;

import Catalogo.Producto;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Mueve el stock de los productos y avisa a los observadores cuando baja del minimo (patron Observer). */
public class Inventario {

    public static final int STOCK_MINIMO_POR_DEFECTO = 10;

    private Map<String, Integer> stockPorProducto = new HashMap<>();
    private Map<String, Integer> stockMinimoPorProducto = new HashMap<>();
    private List<ObservadorStock> observadores = new ArrayList<>();
    private List<Existencia> existencias = new ArrayList<>();
    private List<MovimientoInventario> movimientos = new ArrayList<>();
    private int stockMinimo = STOCK_MINIMO_POR_DEFECTO;

    public Inventario() {
    }

    public void agregarObservador(ObservadorStock observador) {
        observadores.add(observador);
    }

    public void quitarObservador(ObservadorStock observador) {
        observadores.remove(observador);
    }

    public void reducirStock(Producto producto, int cantidad) {
        int nuevo = Math.max(0, producto.getStock() - cantidad);
        producto.actualizarStock(nuevo);
        if (nuevo <= stockMinimo) {
            for (ObservadorStock observador : observadores) {
                observador.notificarStockBajo(producto, nuevo);
            }
        }
    }

    public void incrementarStock(Producto producto, int cantidad) {
        producto.actualizarStock(producto.getStock() + cantidad);
    }

    public int consultarStock(String sku) {
        return stockPorProducto.getOrDefault(sku, 0);
    }

    public void obtenerExistencia() {
    }

    public void registrarEntrada() {
    }

    public void registrarSalida() {
    }

    public void reservar() {
    }

    public void liberarReserva() {
    }

    public int getStockMinimo() {
        return stockMinimo;
    }

    public void setStockMinimo(int stockMinimo) {
        this.stockMinimo = stockMinimo;
    }

    public Map<String, Integer> getStockPorProducto() {
        return stockPorProducto;
    }

    public void setStockPorProducto(Map<String, Integer> stockPorProducto) {
        this.stockPorProducto = stockPorProducto;
    }

    public Map<String, Integer> getStockMinimoPorProducto() {
        return stockMinimoPorProducto;
    }

    public void setStockMinimoPorProducto(Map<String, Integer> stockMinimoPorProducto) {
        this.stockMinimoPorProducto = stockMinimoPorProducto;
    }

    public List<ObservadorStock> getObservadores() {
        return observadores;
    }

    public void setObservadores(List<ObservadorStock> observadores) {
        this.observadores = observadores;
    }

    public List<Existencia> getExistencias() {
        return existencias;
    }

    public void setExistencias(List<Existencia> existencias) {
        this.existencias = existencias;
    }

    public List<MovimientoInventario> getMovimientos() {
        return movimientos;
    }

    public void setMovimientos(List<MovimientoInventario> movimientos) {
        this.movimientos = movimientos;
    }
}
