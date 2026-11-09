package Servicios;

import Json.JsonEscritor;
import Json.JsonLector;
import Ventas.Devolucion;
import Ventas.EstadoDevolucion;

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

public class RepositorioDevolucionJson implements IRepositorio<Devolucion, Long> {

    private final String rutaArchivo;

    public RepositorioDevolucionJson(String rutaArchivo) {
        this.rutaArchivo = rutaArchivo;
    }

    @Override
    public void guardar(Devolucion entidad) {
        List<Devolucion> devoluciones = listarTodos();
        if (entidad.getId() == null) {
            entidad.setId(devoluciones.stream().mapToLong(Devolucion::getId).max().orElse(0L) + 1);
            devoluciones.add(entidad);
        } else {
            boolean reemplazada = false;
            for (int i = 0; i < devoluciones.size(); i++) {
                if (devoluciones.get(i).getId().equals(entidad.getId())) {
                    devoluciones.set(i, entidad);
                    reemplazada = true;
                    break;
                }
            }
            if (!reemplazada) {
                devoluciones.add(entidad);
            }
        }
        escribir(devoluciones);
    }

    @Override
    public Optional<Devolucion> buscarPorId(Long id) {
        return listarTodos().stream().filter(d -> d.getId().equals(id)).findFirst();
    }

    public List<Devolucion> listarPorCliente(long clienteId) {
        List<Devolucion> resultado = new ArrayList<>();
        for (Devolucion d : listarTodos()) {
            if (d.getClienteId() != null && d.getClienteId() == clienteId) {
                resultado.add(d);
            }
        }
        return resultado;
    }

    /** Devolucion solicitada o aprobada de un pedido (ya no se puede pedir otra). */
    public Optional<Devolucion> buscarActivaPorPedido(long pedidoId) {
        return listarTodos().stream()
                .filter(d -> d.getPedidoId() != null && d.getPedidoId() == pedidoId && d.getEstado() != EstadoDevolucion.RECHAZADA)
                .findFirst();
    }

    @Override
    public List<Devolucion> listarTodos() {
        if (!Files.exists(Path.of(rutaArchivo))) {
            return new ArrayList<>();
        }
        try {
            List<Devolucion> devoluciones = new ArrayList<>();
            for (Object item : (List<?>) JsonLector.parsearArchivo(rutaArchivo)) {
                devoluciones.add(aDevolucion((Map<?, ?>) item));
            }
            return devoluciones;
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo leer " + rutaArchivo, e);
        }
    }

    @Override
    public void eliminar(Long id) {
        List<Devolucion> devoluciones = listarTodos();
        devoluciones.removeIf(d -> d.getId().equals(id));
        escribir(devoluciones);
    }

    private void escribir(List<Devolucion> devoluciones) {
        List<Object> lista = new ArrayList<>();
        for (Devolucion d : devoluciones) {
            Map<String, Object> mapa = new LinkedHashMap<>();
            mapa.put("id", d.getId());
            mapa.put("pedidoId", d.getPedidoId());
            mapa.put("clienteId", d.getClienteId());
            mapa.put("clienteNombre", d.getClienteNombre());
            mapa.put("motivo", d.getMotivo());
            mapa.put("fecha", d.getFecha() == null ? null : d.getFecha().toString());
            mapa.put("estado", d.getEstado().name());
            mapa.put("montoReembolsado", d.getMontoReembolsado());
            mapa.put("comentarioAdministrador", d.getComentarioAdministrador());
            mapa.put("fechaResolucion", d.getFechaResolucion() == null ? null : d.getFechaResolucion().toString());
            lista.add(mapa);
        }
        try {
            JsonEscritor.escribirArchivo(rutaArchivo, lista);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo escribir " + rutaArchivo, e);
        }
    }

    private Devolucion aDevolucion(Map<?, ?> mapa) {
        Devolucion d = new Devolucion();
        d.setId(((Number) mapa.get("id")).longValue());
        d.setPedidoId(numero(mapa.get("pedidoId")));
        d.setClienteId(numero(mapa.get("clienteId")));
        d.setClienteNombre((String) mapa.get("clienteNombre"));
        d.setMotivo((String) mapa.get("motivo"));
        if (mapa.get("fecha") != null) {
            d.setFecha(LocalDateTime.parse((String) mapa.get("fecha")));
        }
        d.setEstado(EstadoDevolucion.valueOf((String) mapa.get("estado")));
        Object monto = mapa.get("montoReembolsado");
        d.setMontoReembolsado(monto == null ? 0 : ((Number) monto).doubleValue());
        d.setComentarioAdministrador((String) mapa.get("comentarioAdministrador"));
        if (mapa.get("fechaResolucion") != null) {
            d.setFechaResolucion(LocalDateTime.parse((String) mapa.get("fechaResolucion")));
        }
        return d;
    }

    private Long numero(Object valor) {
        return valor == null ? null : ((Number) valor).longValue();
    }
}
