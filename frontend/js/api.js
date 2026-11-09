/* Cliente minimo de la API de A-Store. Guarda el token en localStorage. */
const Api = (() => {
  const CLAVE_TOKEN = "astore_token";
  const CLAVE_USUARIO = "astore_usuario";

  class ErrorApi extends Error {
    constructor(mensaje, estado) {
      super(mensaje);
      this.estado = estado;
    }
  }

  function leer(clave) {
    try { return localStorage.getItem(clave); } catch (e) { return null; }
  }

  function escribir(clave, valor) {
    try {
      if (valor === null) localStorage.removeItem(clave);
      else localStorage.setItem(clave, valor);
    } catch (e) { /* almacenamiento no disponible */ }
  }

  function token() { return leer(CLAVE_TOKEN); }

  // Cada pagina puede registrar aqui que hacer cuando el servidor responde 401 con una sesion guardada.
  let alNoAutorizado = null;

  function usuario() {
    const crudo = leer(CLAVE_USUARIO);
    if (!crudo) return null;
    try { return JSON.parse(crudo); } catch (e) { return null; }
  }

  function esInvitado() {
    const u = usuario();
    return !!u && (u.tipo === "INVITADO" || u.rol === "INVITADO");
  }

  function guardarSesion(datos) {
    escribir(CLAVE_TOKEN, datos.token);
    escribir(CLAVE_USUARIO, JSON.stringify(datos.usuario));
  }

  function limpiarSesion() {
    escribir(CLAVE_TOKEN, null);
    escribir(CLAVE_USUARIO, null);
  }

  async function peticion(metodo, ruta, cuerpo) {
    const cabeceras = { Accept: "application/json" };
    const opciones = { method: metodo, headers: cabeceras };
    if (cuerpo !== undefined) {
      cabeceras["Content-Type"] = "application/json";
      opciones.body = JSON.stringify(cuerpo);
    }
    const t = token();
    if (t) cabeceras.Authorization = "Bearer " + t;

    let respuesta;
    try {
      respuesta = await fetch(ruta, opciones);
    } catch (e) {
      throw new ErrorApi("No se pudo conectar con el servidor. Verifica que este encendido (python3 server.py).", 0);
    }

    let datos = null;
    try { datos = await respuesta.json(); } catch (e) { /* sin cuerpo JSON */ }

    if (respuesta.status === 401 && t && alNoAutorizado) {
      alNoAutorizado();
    }

    if (!respuesta.ok) {
      const mensaje = datos && datos.error ? datos.error : "Error " + respuesta.status;
      throw new ErrorApi(mensaje, respuesta.status);
    }
    return datos;
  }

  return {
    ErrorApi,
    alNoAutorizado(funcion) { alNoAutorizado = funcion; },
    token,
    usuario,
    esInvitado,
    guardarSesion,
    limpiarSesion,
    get: (ruta) => peticion("GET", ruta),
    post: (ruta, cuerpo) => peticion("POST", ruta, cuerpo === undefined ? {} : cuerpo),
    put: (ruta, cuerpo) => peticion("PUT", ruta, cuerpo),
    del: (ruta) => peticion("DELETE", ruta),

    /** Devuelve el usuario si el token guardado sigue siendo valido; si no, limpia la sesion. */
    async sesionVigente() {
      if (!token()) return null;
      try {
        const yo = await peticion("GET", "/api/yo");
        escribir(CLAVE_USUARIO, JSON.stringify(yo));
        return yo;
      } catch (e) {
        if (e.estado === 401) limpiarSesion();
        return null;
      }
    },
  };
})();
