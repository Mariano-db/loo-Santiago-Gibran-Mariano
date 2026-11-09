package Utils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.security.spec.InvalidKeySpecException;
import java.util.Base64;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/**
 * Hash de contrasenas con PBKDF2-HMAC-SHA256 (lento a proposito, para frenar ataques de fuerza bruta).
 * Formato guardado: pbkdf2$ITERACIONES$HASH_BASE64. Los hashes antiguos (SHA-256 simple) se siguen
 * aceptando y se actualizan al formato nuevo en el siguiente inicio de sesion correcto.
 */
public class HashUtil {

    private static final String PREFIJO = "pbkdf2$";
    private static final int ITERACIONES = 120_000;
    private static final int BITS_HASH = 256;
    private static final SecureRandom RANDOM = new SecureRandom();

    private HashUtil() {
    }

    public static String generarSal() {
        byte[] sal = new byte[16];
        RANDOM.nextBytes(sal);
        return Base64.getEncoder().encodeToString(sal);
    }

    /** Hash nuevo (PBKDF2) de la contrasena con la sal indicada. */
    public static String hashear(String password, String sal) {
        return PREFIJO + ITERACIONES + "$" + pbkdf2(password, sal, ITERACIONES);
    }

    /** Verifica la contrasena contra un hash guardado, sea del formato nuevo o del antiguo. */
    public static boolean verificar(String password, String sal, String almacenado) {
        if (password == null || sal == null || almacenado == null) {
            return false;
        }
        if (almacenado.startsWith(PREFIJO)) {
            String[] partes = almacenado.split("\\$");
            if (partes.length != 3) {
                return false;
            }
            int iteraciones;
            try {
                iteraciones = Integer.parseInt(partes[1]);
            } catch (NumberFormatException e) {
                return false;
            }
            return coinciden(pbkdf2(password, sal, iteraciones), partes[2]);
        }
        return coinciden(sha256Antiguo(password, sal), almacenado);
    }

    /** True si el hash guardado es del formato antiguo o usa menos iteraciones que las actuales. */
    public static boolean necesitaActualizar(String almacenado) {
        if (almacenado == null || !almacenado.startsWith(PREFIJO)) {
            return true;
        }
        String[] partes = almacenado.split("\\$");
        try {
            return partes.length != 3 || Integer.parseInt(partes[1]) < ITERACIONES;
        } catch (NumberFormatException e) {
            return true;
        }
    }

    public static boolean coinciden(String hashA, String hashB) {
        return MessageDigest.isEqual(
                hashA.getBytes(StandardCharsets.UTF_8),
                hashB.getBytes(StandardCharsets.UTF_8));
    }

    private static String pbkdf2(String password, String sal, int iteraciones) {
        try {
            PBEKeySpec especificacion = new PBEKeySpec(password.toCharArray(), Base64.getDecoder().decode(sal), iteraciones, BITS_HASH);
            byte[] hash = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(especificacion).getEncoded();
            return Base64.getEncoder().encodeToString(hash);
        } catch (NoSuchAlgorithmException | InvalidKeySpecException e) {
            throw new IllegalStateException("PBKDF2 no esta disponible", e);
        }
    }

    private static String sha256Antiguo(String password, String sal) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            digest.update(Base64.getDecoder().decode(sal));
            byte[] hash = digest.digest(password.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 no esta disponible", e);
        }
    }
}
