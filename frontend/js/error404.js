document.getElementById("volver").addEventListener("click", function () {
  if (history.length > 1) history.back(); else location.href = "/dashboard.html";
});
