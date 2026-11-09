/*
 * Guardia de acceso del navegador. Se carga en el <head> de las paginas protegidas para que,
 * si no hay sesion, se redirija al login antes de pintar nada.
 *
 * Ojo: la seguridad real esta en el servidor (entrega estas paginas solo con una sesion valida y la
 * API valida cada peticion). Esta guardia solo evita parpadeos y cubre el boton "Atras" tras cerrar sesion.
 */
(function () {
  "use strict";

  function leer(clave) {
    try { return localStorage.getItem(clave); } catch (e) { return null; }
  }

  function irAlLogin() {
    window.location.replace("login.html");
  }

  if (!leer("astore_token")) {
    irAlLogin();
    return;
  }

  // Panel de administracion: si la cuenta guardada no tiene permisos, no se muestra.
  var script = document.currentScript;
  if (script && script.dataset.requiere === "administracion") {
    try {
      var usuario = JSON.parse(leer("astore_usuario") || "null");
      if (usuario && Array.isArray(usuario.permisos) && usuario.permisos.length === 0) {
        window.location.replace("dashboard.html");
        return;
      }
    } catch (e) { /* datos ilegibles: lo resuelve la verificacion con el servidor */ }
  }

  // Volver con "Atras" a una pagina de la cache despues de cerrar sesion.
  window.addEventListener("pageshow", function (evento) {
    if (evento.persisted && !leer("astore_token")) irAlLogin();
  });

  // Cerrar sesion en otra pestana.
  window.addEventListener("storage", function (evento) {
    if (evento.key === "astore_token" && !evento.newValue) irAlLogin();
  });
})();
