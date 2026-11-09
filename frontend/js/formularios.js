/* Utilidades compartidas por los formularios de acceso. */
const Formularios = (() => {
  const DESTINO = "dashboard.html";

  function mostrarAviso(mensaje) {
    const aviso = document.getElementById("aviso");
    aviso.textContent = mensaje;
    aviso.hidden = false;
  }

  function ocultarAviso() {
    document.getElementById("aviso").hidden = true;
  }

  function errorCampo(id, mensaje) {
    const entrada = document.getElementById(id);
    const texto = document.getElementById("error-" + id);
    if (mensaje) {
      entrada.setAttribute("aria-invalid", "true");
      entrada.setAttribute("aria-describedby", "error-" + id);
      texto.textContent = mensaje;
      texto.hidden = false;
    } else {
      entrada.removeAttribute("aria-invalid");
      texto.hidden = true;
      texto.textContent = "";
    }
  }

  function limpiarErrores(ids) {
    ids.forEach((id) => errorCampo(id, null));
  }

  function cargando(boton, activo, textoCargando) {
    const spinner = boton.querySelector(".boton__spinner");
    const texto = boton.querySelector(".boton__texto");
    if (activo) {
      boton.dataset.texto = texto.textContent;
      texto.textContent = textoCargando;
    } else if (boton.dataset.texto) {
      texto.textContent = boton.dataset.texto;
    }
    spinner.hidden = !activo;
    boton.disabled = activo;
  }

  function configurarOjo(botonId, campoId) {
    const boton = document.getElementById(botonId);
    const campo = document.getElementById(campoId);
    boton.addEventListener("click", () => {
      const mostrar = campo.type === "password";
      campo.type = mostrar ? "text" : "password";
      boton.setAttribute("aria-pressed", String(mostrar));
      boton.setAttribute("aria-label", mostrar ? "Ocultar contraseña" : "Mostrar contraseña");
    });
  }

  function correoValido(texto) {
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(texto);
  }

  function irAlInicio() {
    window.location.replace(DESTINO);
  }

  /** Si ya hay una sesion valida, salta directo al inicio. */
  async function redirigirSiHaySesion() {
    const usuario = await Api.sesionVigente();
    const esInvitado = usuario && (usuario.tipo === "INVITADO" || usuario.rol === "INVITADO");
    if (usuario && !esInvitado) irAlInicio();
  }

  return { mostrarAviso, ocultarAviso, errorCampo, limpiarErrores, cargando, configurarOjo, correoValido, irAlInicio, redirigirSiHaySesion };
})();
