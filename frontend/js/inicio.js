/* Pagina de entrada: manda al login o a la tienda segun haya sesion. */
(function () {
  var destino = "login.html";
  try {
    if (localStorage.getItem("astore_token")) destino = "dashboard.html";
  } catch (e) { /* sin almacenamiento: login */ }
  window.location.replace(destino);
})();
