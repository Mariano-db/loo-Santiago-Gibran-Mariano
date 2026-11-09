package clasereportes;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Resultado de un reporte: columnas, filas y un resumen con cifras clave. */
public class TablaReporte {

    private final String titulo;
    private final String periodo;
    private final List<String> columnas = new ArrayList<>();
    private final List<List<Object>> filas = new ArrayList<>();
    private final Map<String, Object> resumen = new LinkedHashMap<>();

    public TablaReporte(String titulo, String periodo, List<String> columnas) {
        this.titulo = titulo;
        this.periodo = periodo;
        this.columnas.addAll(columnas);
    }

    public void agregarFila(Object... celdas) {
        List<Object> fila = new ArrayList<>();
        for (Object celda : celdas) {
            fila.add(celda);
        }
        filas.add(fila);
    }

    public void resumen(String clave, Object valor) {
        resumen.put(clave, valor);
    }

    public String getTitulo() {
        return titulo;
    }

    public String getPeriodo() {
        return periodo;
    }

    public List<String> getColumnas() {
        return columnas;
    }

    public List<List<Object>> getFilas() {
        return filas;
    }

    public Map<String, Object> getResumen() {
        return resumen;
    }

    /** Estructura lista para serializar a JSON. */
    public Map<String, Object> aMapa() {
        Map<String, Object> mapa = new LinkedHashMap<>();
        mapa.put("titulo", titulo);
        mapa.put("periodo", periodo);
        mapa.put("columnas", new ArrayList<Object>(columnas));
        mapa.put("filas", new ArrayList<Object>(filas));
        mapa.put("resumen", resumen);
        return mapa;
    }

    /** CSV con el resumen al final, pensado para abrirse en Excel. */
    public String aCsv() {
        StringBuilder sb = new StringBuilder();
        sb.append(celda(titulo)).append('\n');
        sb.append(celda(periodo)).append("\n\n");
        sb.append(String.join(",", columnas.stream().map(TablaReporte::celda).toList())).append('\n');
        for (List<Object> fila : filas) {
            sb.append(String.join(",", fila.stream().map(TablaReporte::celda).toList())).append('\n');
        }
        if (!resumen.isEmpty()) {
            sb.append('\n').append(celda("Resumen")).append('\n');
            resumen.forEach((clave, valor) -> sb.append(celda(clave)).append(',').append(celda(valor)).append('\n'));
        }
        return sb.toString();
    }

    private static String celda(Object valor) {
        if (valor == null) {
            return "";
        }
        String texto;
        if (valor instanceof Double || valor instanceof Float) {
            texto = String.format(Locale.US, "%.2f", ((Number) valor).doubleValue());
        } else {
            texto = String.valueOf(valor);
        }
        // Evita que Excel interprete una celda de texto como formula.
        if (!texto.isEmpty() && "=+-@".indexOf(texto.charAt(0)) >= 0 && !(valor instanceof Number)) {
            texto = "'" + texto;
        }
        if (texto.contains(",") || texto.contains("\"") || texto.contains("\n")) {
            texto = "\"" + texto.replace("\"", "\"\"") + "\"";
        }
        return texto;
    }
}
