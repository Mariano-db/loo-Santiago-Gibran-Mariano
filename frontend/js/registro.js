(() => {
  const formulario = document.getElementById("formulario");
  const botonEnviar = document.getElementById("enviar");
  const CAMPOS = ["nombre", "email", "password", "confirmar"];
  const LONGITUD_MINIMA = 8;

  Formularios.configurarOjo("ver-password", "password");
  Formularios.redirigirSiHaySesion();

  function evaluarPassword(password) {
    return {
      longitud: password.length >= LONGITUD_MINIMA,
      letra: /\p{L}/u.test(password),
      numero: /\d/.test(password),
    };
  }

  function pintarRequisitos(password) {
    const estado = evaluarPassword(password);
    document.querySelectorAll("#requisitos li").forEach((li) => {
      li.classList.toggle("cumple", estado[li.dataset.requisito]);
    });
    return estado.longitud && estado.letra && estado.numero;
  }

  document.getElementById("password").addEventListener("input", (e) => pintarRequisitos(e.target.value));

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    Formularios.ocultarAviso();
    Formularios.limpiarErrores(CAMPOS);

    const nombre = document.getElementById("nombre").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const confirmar = document.getElementById("confirmar").value;

    let valido = true;
    if (!nombre) {
      Formularios.errorCampo("nombre", "Escribe tu nombre.");
      valido = false;
    }
    if (!email) {
      Formularios.errorCampo("email", "Escribe tu correo.");
      valido = false;
    } else if (!Formularios.correoValido(email)) {
      Formularios.errorCampo("email", "El correo no tiene un formato válido.");
      valido = false;
    }
    if (!pintarRequisitos(password)) {
      Formularios.errorCampo("password", "La contraseña no cumple los requisitos.");
      valido = false;
    }
    if (confirmar !== password) {
      Formularios.errorCampo("confirmar", "Las contraseñas no coinciden.");
      valido = false;
    }
    if (!valido) {
      const primero = formulario.querySelector('[aria-invalid="true"]');
      if (primero) primero.focus();
      return;
    }

    Formularios.cargando(botonEnviar, true, "Creando cuenta…");
    try {
      const datos = await Api.post("/api/registro", { nombre, email, password });
      Api.guardarSesion(datos);
      Formularios.irAlInicio();
    } catch (error) {
      if (error.estado === 400 && /correo/i.test(error.message)) {
        Formularios.errorCampo("email", error.message);
        document.getElementById("email").focus();
      } else {
        Formularios.mostrarAviso(error.message);
      }
      Formularios.cargando(botonEnviar, false);
    }
  });
})();
