package clasereportes;

import java.time.LocalDate;

/** Reporte base (patron Template Method): cada tipo arma su tabla y la base la exporta. */
public abstract class Reporte {

    protected String titulo;
    protected LocalDate fechaInicio;
    protected LocalDate fechaFin;

    public Reporte() {
    }

    /** Texto del reporte en formato CSV. */
    public final String generar() {
        return generarCuerpo();
    }

    protected String generarCuerpo() {
        return tabla().aCsv();
    }

    public final TablaReporte tabla() {
        return construir();
    }

    protected abstract TablaReporte construir();

    protected String descripcionPeriodo() {
        if (fechaInicio == null && fechaFin == null) {
            return "Todo el historial";
        }
        return "Del " + (fechaInicio == null ? "inicio" : fechaInicio) + " al " + (fechaFin == null ? "hoy" : fechaFin);
    }

    protected boolean dentroDelPeriodo(java.time.LocalDateTime fecha) {
        if (fecha == null) {
            return fechaInicio == null && fechaFin == null;
        }
        LocalDate dia = fecha.toLocalDate();
        return (fechaInicio == null || !dia.isBefore(fechaInicio)) && (fechaFin == null || !dia.isAfter(fechaFin));
    }

    public String getTitulo() {
        return titulo;
    }

    public void setTitulo(String titulo) {
        this.titulo = titulo;
    }

    public LocalDate getFechaInicio() {
        return fechaInicio;
    }

    public void setFechaInicio(LocalDate fechaInicio) {
        this.fechaInicio = fechaInicio;
    }

    public LocalDate getFechaFin() {
        return fechaFin;
    }

    public void setFechaFin(LocalDate fechaFin) {
        this.fechaFin = fechaFin;
    }
}
