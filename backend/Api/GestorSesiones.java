package Api;

import claseseguridad.Usuario;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class GestorSesiones {

    private static final Duration INACTIVIDAD_MAXIMA = Duration.ofHours(12);
    private static final Duration VIDA_MAXIMA = Duration.ofHours(24);
    private static final int TOPE_SESIONES = 5000;

    private final Map<String, Sesion> sesiones = new ConcurrentHashMap<>();
    private final SecureRandom aleatorio = new SecureRandom();

    public Sesion crear(Usuario usuario) {
        if (sesiones.size() >= TOPE_SESIONES) {
            depurar();
            if (sesiones.size() >= TOPE_SESIONES) {
                throw new ApiException(503, "Hay demasiadas sesiones activas, intenta de nuevo mas tarde");
            }
        }
        byte[] bytes = new byte[32];
        aleatorio.nextBytes(bytes);
        String token = HexFormat.of().formatHex(bytes);
        Sesion sesion = new Sesion(token, usuario);
        sesiones.put(token, sesion);
        return sesion;
    }

    public Sesion obtener(String token) {
        if (token == null) {
            return null;
        }
        Sesion sesion = sesiones.get(token);
        if (sesion == null) {
            return null;
        }
        if (caducada(sesion)) {
            sesiones.remove(token);
            return null;
        }
        sesion.tocar();
        return sesion;
    }

    private boolean caducada(Sesion sesion) {
        Instant ahora = Instant.now();
        return Duration.between(sesion.getUltimoUso(), ahora).compareTo(INACTIVIDAD_MAXIMA) > 0
                || Duration.between(sesion.getCreada(), ahora).compareTo(VIDA_MAXIMA) > 0;
    }

    private void depurar() {
        sesiones.values().removeIf(this::caducada);
    }

    /** Cierra todas las sesiones de una cuenta (por ejemplo, al desactivarla). */
    public void cerrarDeUsuario(long usuarioId) {
        sesiones.values().removeIf(s -> s.getUsuario().getId() == usuarioId && usuarioId != 0);
    }

    public void cerrar(String token) {
        if (token != null) {
            sesiones.remove(token);
        }
    }
}
