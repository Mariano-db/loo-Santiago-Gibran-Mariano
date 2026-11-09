(() => {
  const formulario = document.getElementById("formulario");
  const botonEnviar = document.getElementById("enviar");
  const botonInvitado = document.getElementById("invitado");
  const CAMPOS = ["email", "password"];

  Formularios.configurarOjo("ver-password", "password");
  Formularios.redirigirSiHaySesion();

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    Formularios.ocultarAviso();
    Formularios.limpiarErrores(CAMPOS);

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    let valido = true;
    if (!email) {
      Formularios.errorCampo("email", "Escribe tu correo.");
      valido = false;
    } else if (!Formularios.correoValido(email)) {
      Formularios.errorCampo("email", "El correo no tiene un formato válido.");
      valido = false;
    }
    if (!password) {
      Formularios.errorCampo("password", "Escribe tu contraseña.");
      valido = false;
    }
    if (!valido) {
      const primero = formulario.querySelector('[aria-invalid="true"]');
      if (primero) primero.focus();
      return;
    }

    Formularios.cargando(botonEnviar, true, "Entrando…");
    botonInvitado.disabled = true;
    try {
      const datos = await Api.post("/api/login", { email, password });
      Api.guardarSesion(datos);
      Formularios.irAlInicio();
    } catch (error) {
      Formularios.mostrarAviso(error.message);
      Formularios.cargando(botonEnviar, false);
      botonInvitado.disabled = false;
    }
  });

  botonInvitado.addEventListener("click", async () => {
    Formularios.ocultarAviso();
    botonInvitado.disabled = true;
    botonEnviar.disabled = true;
    try {
      const datos = await Api.post("/api/invitado");
      Api.guardarSesion(datos);
      Formularios.irAlInicio();
    } catch (error) {
      Formularios.mostrarAviso(error.message);
      botonInvitado.disabled = false;
      botonEnviar.disabled = false;
    }
  });
})();
