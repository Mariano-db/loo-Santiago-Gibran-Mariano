package Api;

public final class Respuesta {

    private final int estado;
    private final Object cuerpo;
    private final String tipoContenido;
    private final String nombreArchivo;
    private final java.util.Map<String, String> cabeceras = new java.util.LinkedHashMap<>();

    private Respuesta(int estado, Object cuerpo) {
        this(estado, cuerpo, null, null);
    }

    private Respuesta(int estado, Object cuerpo, String tipoContenido, String nombreArchivo) {
        this.estado = estado;
        this.cuerpo = cuerpo;
        this.tipoContenido = tipoContenido;
        this.nombreArchivo = nombreArchivo;
    }

    /** Descarga de texto plano (por ejemplo un CSV). */
    public static Respuesta archivo(String tipoContenido, String nombreArchivo, String texto) {
        return new Respuesta(200, texto, tipoContenido, nombreArchivo);
    }

    /** Agrega una cabecera HTTP a la respuesta (por ejemplo Set-Cookie). */
    public Respuesta conCabecera(String nombre, String valor) {
        cabeceras.put(nombre, valor);
        return this;
    }

    public java.util.Map<String, String> getCabeceras() {
        return cabeceras;
    }

    public boolean esArchivo() {
        return tipoContenido != null;
    }

    public String getTipoContenido() {
        return tipoContenido;
    }

    public String getNombreArchivo() {
        return nombreArchivo;
    }

    public static Respuesta ok(Object cuerpo) {
        return new Respuesta(200, cuerpo);
    }

    public static Respuesta creado(Object cuerpo) {
        return new Respuesta(201, cuerpo);
    }

    public static Respuesta con(int estado, Object cuerpo) {
        return new Respuesta(estado, cuerpo);
    }

    public int getEstado() {
        return estado;
    }

    public Object getCuerpo() {
        return cuerpo;
    }
}
