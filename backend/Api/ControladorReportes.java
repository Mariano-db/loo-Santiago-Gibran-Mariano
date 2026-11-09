package Api;

import Catalogo.Producto;
import Ventas.Pedido;
import clasereportes.GeneradorReportes;
import clasereportes.Reporte;
import clasereportes.TipoReporte;
import claseseguridad.Permiso;
import claseseguridad.Usuario;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Locale;

/** Generacion de reportes en JSON o CSV, con el permiso que corresponde a cada tipo. */
public class ControladorReportes {

    private final ContextoApi contexto;
    private final GeneradorReportes generador = new GeneradorReportes();

    public ControladorReportes(ContextoApi contexto) {
        this.contexto = contexto;
    }

    public Respuesta generar(Peticion peticion) {
        String tipoTexto = peticion.getParametro("tipo");
        TipoReporte tipo;
        try {
            tipo = TipoReporte.valueOf(tipoTexto.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new ApiException(404, "Tipo de reporte desconocido: " + tipoTexto);
        }

        peticion.usuarioConPermiso(permisoDe(tipo));

        LocalDate desde = fecha(peticion, "desde");
        LocalDate hasta = fecha(peticion, "hasta");
        if (desde != null && hasta != null && hasta.isBefore(desde)) {
            throw new ApiException(400, "La fecha final no puede ser anterior a la inicial");
        }

        List<Pedido> pedidos = contexto.pedidos.listarTodos();
        List<Producto> catalogo = contexto.productos.listarTodos();
        List<Usuario> usuarios = contexto.servicioClientes.listarUsuarios();
        Reporte reporte = generador.crear(tipo, pedidos, catalogo, usuarios, desde, hasta);

        if ("csv".equalsIgnoreCase(peticion.getConsulta("formato"))) {
            String nombre = "reporte-" + tipo.name().toLowerCase(Locale.ROOT) + "-" + LocalDate.now() + ".csv";
            return Respuesta.archivo("text/csv; charset=utf-8", nombre, reporte.generar());
        }
        return Respuesta.ok(reporte.tabla().aMapa());
    }

    private String permisoDe(TipoReporte tipo) {
        switch (tipo) {
            case INVENTARIO:
                return Permiso.GESTIONAR_PRODUCTOS;
            case CLIENTES:
                return Permiso.GESTIONAR_USUARIOS;
            default:
                return Permiso.VER_VENTAS;
        }
    }

    private LocalDate fecha(Peticion peticion, String nombre) {
        String valor = peticion.getConsulta(nombre);
        if (valor == null || valor.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(valor.trim());
        } catch (DateTimeParseException e) {
            throw new ApiException(400, "'" + nombre + "' debe tener el formato AAAA-MM-DD");
        }
    }
}
