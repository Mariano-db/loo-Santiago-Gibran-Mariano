package Api;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/**
 * Freno contra adivinar contrasenas: despues de N fallos dentro de una ventana, la clave queda
 * bloqueada un tiempo. Un acierto reinicia la cuenta. Vive en memoria.
 */
public class LimitadorIntentos {

    private static final class Registro {
        private int fallos;
        private Instant inicioVentana;
        private Instant bloqueadoHasta;
    }

    private final int maximo;
    private final Duration ventana;
    private final Duration bloqueo;
    private final Map<String, Registro> registros = new HashMap<>();

    public LimitadorIntentos(int maximo, Duration ventana, Duration bloqueo) {
        this.maximo = maximo;
        this.ventana = ventana;
        this.bloqueo = bloqueo;
    }

    /** Segundos que faltan para poder reintentar; 0 si no esta bloqueada. */
    public synchronized long segundosRestantes(String clave) {
        Registro registro = registros.get(clave);
        if (registro == null || registro.bloqueadoHasta == null) {
            return 0;
        }
        long restantes = Duration.between(Instant.now(), registro.bloqueadoHasta).toSeconds() + 1;
        if (restantes <= 0) {
            registros.remove(clave);
            return 0;
        }
        return restantes;
    }

    public synchronized void fallo(String clave) {
        Instant ahora = Instant.now();
        Registro registro = registros.computeIfAbsent(clave, k -> new Registro());
        if (registro.inicioVentana == null || Duration.between(registro.inicioVentana, ahora).compareTo(ventana) > 0) {
            registro.inicioVentana = ahora;
            registro.fallos = 0;
        }
        registro.fallos++;
        if (registro.fallos >= maximo) {
            registro.bloqueadoHasta = ahora.plus(bloqueo);
        }
        if (registros.size() > 10_000) {
            registros.values().removeIf(r -> r.bloqueadoHasta == null && Duration.between(r.inicioVentana, ahora).compareTo(ventana) > 0);
        }
    }

    public synchronized void exito(String clave) {
        registros.remove(clave);
    }
}
