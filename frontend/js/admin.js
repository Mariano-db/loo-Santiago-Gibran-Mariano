/* Panel de administrador: control de acceso, menu y navegacion por secciones. */
(() => {
  const { h, vaciar } = Ui;
  const menu = document.getElementById("admin-menu");
  const contenido = document.getElementById("admin-contenido");
  let usuario = null;
  let visibles = [];
  let ficha = 0;

  function permitida(seccion) {
    if (seccion.visiblePara) return seccion.visiblePara(usuario);
    return !seccion.permiso || usuario.permisos.includes(seccion.permiso);
  }

  // Contadores del menu: alertas de stock pendientes y devoluciones por revisar.
  Admin.insignias = {};
  Admin.refrescarInsignias = async function () {
    const tareas = [];
    if (usuario.permisos.includes("GESTIONAR_PRODUCTOS")) {
      tareas.push(Api.get("/api/admin/alertas").then((a) => { Admin.insignias.alertas = a.filter((x) => !x.atendida).length; }));
    }
    if (usuario.permisos.includes("VER_VENTAS")) {
      tareas.push(Api.get("/api/admin/devoluciones").then((d) => { Admin.insignias.devoluciones = d.filter((x) => x.estado === "SOLICITADA").length; }));
    }
    try { await Promise.all(tareas); } catch (e) { /* los contadores son opcionales */ }
    const actual = (visibles.find((s) => "#" + s.id === location.hash) || visibles[0] || {}).id;
    pintarMenu(actual);
  };

  function pintarMenu(actual) {
    vaciar(menu);
    visibles.forEach((s) => {
      const cuenta = Admin.insignias[s.id];
      menu.append(h("button", {
        type: "button", class: "admin__enlace", "aria-current": s.id === actual ? "page" : null,
        onclick: () => { if (location.hash !== "#" + s.id) location.hash = s.id; else mostrar(s.id); },
      }, s.titulo, cuenta ? h("span", { class: "cuenta-chica cuenta-chica--alerta", "aria-label": cuenta + " pendientes" }, String(cuenta)) : null));
    });
  }

  async function mostrar(id) {
    const seccion = visibles.find((s) => s.id === id) || visibles[0];
    const miFicha = ++ficha;
    pintarMenu(seccion.id);
    document.title = seccion.titulo + " · Panel · A-Store Anáhuac Cancún";
    vaciar(contenido);
    contenido.append(Ui.esqueletoCabecera(), Ui.esqueletoTabla(6, 5));
    try {
      const marco = h("div", {});
      await seccion.render(marco, { usuario });
      if (miFicha !== ficha) return;
      vaciar(contenido);
      contenido.append(marco);
    } catch (error) {
      if (miFicha !== ficha) return;
      vaciar(contenido);
      contenido.append(h("div", { class: "vacio vacio--rejilla" },
        h("p", { class: "vacio__titulo" }, "No se pudo cargar esta sección"),
        h("p", {}, error.message),
        h("button", { type: "button", class: "boton boton--primario boton--chico", style: "width:auto", onclick: () => mostrar(seccion.id) }, "Reintentar")));
    }
  }

  function sinAcceso(titulo, texto) {
    document.getElementById("admin").style.gridTemplateColumns = "1fr";
    menu.hidden = true;
    vaciar(contenido);
    contenido.append(h("div", { class: "vacio vacio--rejilla" },
      h("p", { class: "vacio__titulo" }, titulo),
      h("p", {}, texto),
      h("a", { class: "boton boton--primario boton--chico", href: "dashboard.html", style: "width:auto" }, "Volver a la tienda")));
  }

  async function iniciar() {
    Api.alNoAutorizado(() => {
      Api.limpiarSesion();
      window.location.replace("login.html");
    });

    usuario = await Api.sesionVigente();
    if (!usuario) {
      window.location.replace("login.html");
      return;
    }
    document.getElementById("admin-usuario").textContent = usuario.nombre;

    visibles = Admin.secciones.filter(permitida);
    const conPermisos = visibles.filter((s) => s.permiso || s.visiblePara);
    if (conPermisos.length === 0) {
      sinAcceso("No tienes acceso al panel", "Tu cuenta no tiene permisos de administración.");
      return;
    }

    // Orden fijo de las secciones
    const orden = ["resumen", "productos", "alertas", "pedidos", "devoluciones", "cupones", "reportes", "usuarios"];
    visibles.sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id));

    window.addEventListener("hashchange", () => mostrar(location.hash.slice(1)));
    mostrar(location.hash.slice(1));
    Admin.refrescarInsignias();
  }

  iniciar();
})();
