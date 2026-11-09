package Api;

import claseseguridad.Cliente;
import claseseguridad.TipoCliente;
import claseseguridad.Usuario;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

public class ControladorAuth {

    private final ContextoApi contexto;

    public ControladorAuth(ContextoApi contexto) {
        this.contexto = contexto;
    }

    public Respuesta registro(Peticion peticion) {
        String nombre = peticion.texto("nombre");
        String email = peticion.texto("email");
        String password = peticion.textoCrudo("password");

        Cliente cliente;
        try {
            cliente = contexto.servicioClientes.registrarCliente(nombre, email, password);
        } catch (IllegalArgumentException e) {
            throw new ApiException(400, e.getMessage());
        }
        cliente.iniciarSesion(password);
        return conCookie(Respuesta.creado(sesionIniciada(contexto.sesiones.crear(cliente))));
    }

    public Respuesta login(Peticion peticion) {
        String email = peticion.texto("email");
        String password = peticion.textoCrudo("password");

        String ip = peticion.getIp();
        String claveCuenta = ip + "|" + (email == null ? "" : email.toLowerCase());
        long espera = Math.max(contexto.intentosPorCuenta.segundosRestantes(claveCuenta),
                contexto.intentosPorDireccion.segundosRestantes(ip));
        if (espera > 0) {
            long minutos = (espera + 59) / 60;
            throw new ApiException(429, "Demasiados intentos fallidos. Intenta de nuevo en " + minutos
                    + (minutos == 1 ? " minuto." : " minutos."));
        }

        Optional<Usuario> usuario = contexto.servicioClientes.iniciarSesion(email, password);
        if (usuario.isEmpty()) {
            contexto.intentosPorCuenta.fallo(claveCuenta);
            contexto.intentosPorDireccion.fallo(ip);
            throw new ApiException(401, "Correo o contrasena incorrectos");
        }
        contexto.intentosPorCuenta.exito(claveCuenta);
        return conCookie(Respuesta.ok(sesionIniciada(contexto.sesiones.crear(usuario.get()))));
    }

    public Respuesta invitado(Peticion peticion) {
        Cliente invitado = new Cliente();
        invitado.setNombre("Invitado");
        invitado.setTipo(TipoCliente.INVITADO);
        return conCookie(Respuesta.creado(sesionIniciada(contexto.sesiones.crear(invitado))));
    }

    public Respuesta logout(Peticion peticion) {
        Sesion sesion = peticion.sesionRequerida();
        contexto.servicioClientes.cerrarSesion(sesion.getUsuario());
        contexto.sesiones.cerrar(sesion.getToken());
        return Respuesta.ok(Mapeadores.mensaje("ok", true))
                .conCabecera("Set-Cookie", ServidorApi.COOKIE_SESION + "=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0");
    }

    public Respuesta yo(Peticion peticion) {
        return Respuesta.ok(Mapeadores.usuario(peticion.sesionRequerida().getUsuario()));
    }

    /**
     * Ademas del token (para la API), la sesion viaja en una cookie HttpOnly que solo usa el servidor
     * para decidir si entrega las paginas protegidas. La API no acepta la cookie, asi que no hay CSRF.
     */
    private Respuesta conCookie(Respuesta respuesta) {
        @SuppressWarnings("unchecked")
        Map<String, Object> cuerpo = (Map<String, Object>) respuesta.getCuerpo();
        return respuesta.conCabecera("Set-Cookie", ServidorApi.COOKIE_SESION + "=" + cuerpo.get("token")
                + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200");
    }

    private Map<String, Object> sesionIniciada(Sesion sesion) {
        Map<String, Object> mapa = new LinkedHashMap<>();
        mapa.put("token", sesion.getToken());
        mapa.put("usuario", Mapeadores.usuario(sesion.getUsuario()));
        return mapa;
    }
}
