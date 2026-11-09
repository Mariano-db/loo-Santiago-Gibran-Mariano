package Servicios;

import Inventario.AlertaStock;
import Json.JsonEscritor;
import Json.JsonLector;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public class RepositorioAlertaStockJson implements IRepositorio<AlertaStock, Long> {

    private final String rutaArchivo;

    public RepositorioAlertaStockJson(String rutaArchivo) {
        this.rutaArchivo = rutaArchivo;
    }

    @Override
    public void guardar(AlertaStock entidad) {
        List<AlertaStock> alertas = listarTodos();
        if (entidad.getId() == null) {
            entidad.setId(alertas.stream().mapToLong(AlertaStock::getId).max().orElse(0L) + 1);
            alertas.add(entidad);
        } else {
            boolean reemplazada = false;
            for (int i = 0; i < alertas.size(); i++) {
                if (alertas.get(i).getId().equals(entidad.getId())) {
                    alertas.set(i, entidad);
                    reemplazada = true;
                    break;
                }
            }
            if (!reemplazada) {
                alertas.add(entidad);
            }
        }
        escribir(alertas);
    }

    @Override
    public Optional<AlertaStock> buscarPorId(Long id) {
        return listarTodos().stream().filter(a -> a.getId().equals(id)).findFirst();
    }

    /** Alerta aun pendiente de un producto, si existe. */
    public Optional<AlertaStock> buscarPendientePorProducto(Long productoId) {
        return listarTodos().stream()
                .filter(a -> !a.isAtendida() && a.getProductoId() != null && a.getProductoId().equals(productoId))
                .findFirst();
    }

    @Override
    public List<AlertaStock> listarTodos() {
        if (!Files.exists(Path.of(rutaArchivo))) {
            return new ArrayList<>();
        }
        try {
            List<AlertaStock> alertas = new ArrayList<>();
            for (Object item : (List<?>) JsonLector.parsearArchivo(rutaArchivo)) {
                alertas.add(aAlerta((Map<?, ?>) item));
            }
            return alertas;
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo leer " + rutaArchivo, e);
        }
    }

    @Override
    public void eliminar(Long id) {
        List<AlertaStock> alertas = listarTodos();
        alertas.removeIf(a -> a.getId().equals(id));
        escribir(alertas);
    }

    private void escribir(List<AlertaStock> alertas) {
        List<Object> lista = new ArrayList<>();
        for (AlertaStock alerta : alertas) {
            Map<String, Object> mapa = new LinkedHashMap<>();
            mapa.put("id", alerta.getId());
            mapa.put("productoId", alerta.getProductoId());
            mapa.put("productoNombre", alerta.getProductoNombre());
            mapa.put("sku", alerta.getSku());
            mapa.put("stock", alerta.getStock());
            mapa.put("fecha", alerta.getFecha() == null ? null : alerta.getFecha().toString());
            mapa.put("atendida", alerta.isAtendida());
            lista.add(mapa);
        }
        try {
            JsonEscritor.escribirArchivo(rutaArchivo, lista);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo escribir " + rutaArchivo, e);
        }
    }

    private AlertaStock aAlerta(Map<?, ?> mapa) {
        AlertaStock alerta = new AlertaStock();
        alerta.setId(((Number) mapa.get("id")).longValue());
        Object productoId = mapa.get("productoId");
        alerta.setProductoId(productoId == null ? null : ((Number) productoId).longValue());
        alerta.setProductoNombre((String) mapa.get("productoNombre"));
        alerta.setSku((String) mapa.get("sku"));
        Object stock = mapa.get("stock");
        alerta.setStock(stock == null ? 0 : ((Number) stock).intValue());
        Object fecha = mapa.get("fecha");
        if (fecha != null) {
            alerta.setFecha(LocalDateTime.parse((String) fecha));
        }
        alerta.setAtendida(Boolean.TRUE.equals(mapa.get("atendida")));
        return alerta;
    }
}
