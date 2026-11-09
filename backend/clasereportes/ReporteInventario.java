package clasereportes;

import Catalogo.Producto;

import java.util.ArrayList;
import java.util.List;

/** Existencias actuales y valor del inventario. No depende de fechas. */
public class ReporteInventario extends Reporte {

    private List<Producto> catalogo = new ArrayList<>();
    private int umbralStockBajo = 10;

    public ReporteInventario() {
        this.titulo = "Reporte de inventario";
    }

    @Override
    protected TablaReporte construir() {
        TablaReporte tabla = new TablaReporte(titulo, "Existencias actuales",
                List.of("SKU", "Producto", "Categoria", "Stock", "Precio", "Valor en inventario", "Situacion"));
        int unidades = 0;
        int agotados = 0;
        int pocoStock = 0;
        double valor = 0;

        for (Producto producto : catalogo) {
            String situacion;
            if (!producto.isActivo()) {
                situacion = "Desactivado";
            } else if (producto.getStock() <= 0) {
                situacion = "Agotado";
                agotados++;
            } else if (producto.getStock() <= umbralStockBajo) {
                situacion = "Poco stock";
                pocoStock++;
            } else {
                situacion = "Disponible";
            }
            double valorProducto = producto.getStock() * producto.getPrecioUnitario();
            unidades += producto.getStock();
            valor += valorProducto;
            tabla.agregarFila(
                    producto.getSku(),
                    producto.getNombre(),
                    producto.getCategoria() == null ? "" : producto.getCategoria().getNombre(),
                    producto.getStock(),
                    producto.getPrecioUnitario(),
                    valorProducto,
                    situacion);
        }

        tabla.resumen("Productos", catalogo.size());
        tabla.resumen("Unidades en stock", unidades);
        tabla.resumen("Valor del inventario", valor);
        tabla.resumen("Agotados", agotados);
        tabla.resumen("Con poco stock", pocoStock);
        return tabla;
    }

    public List<Producto> getCatalogo() {
        return catalogo;
    }

    public void setCatalogo(List<Producto> catalogo) {
        this.catalogo = catalogo;
    }

    public int getUmbralStockBajo() {
        return umbralStockBajo;
    }

    public void setUmbralStockBajo(int umbralStockBajo) {
        this.umbralStockBajo = umbralStockBajo;
    }
}
