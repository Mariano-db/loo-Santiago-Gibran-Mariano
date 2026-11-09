/* Utilidades de interfaz: construccion segura de DOM, formato de dinero y avisos. */
const Ui = (() => {
  const dinero = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

  /** Crea un elemento; los textos se insertan como texto, nunca como HTML. */
  function h(etiqueta, propiedades, ...hijos) {
    const elemento = document.createElement(etiqueta);
    for (const [clave, valor] of Object.entries(propiedades || {})) {
      if (valor === null || valor === undefined || valor === false) continue;
      if (clave === "class") elemento.className = valor;
      else if (clave.startsWith("on")) elemento.addEventListener(clave.slice(2), valor);
      else if (valor === true) elemento.setAttribute(clave, "");
      else elemento.setAttribute(clave, valor);
    }
    for (const hijo of hijos.flat()) {
      if (hijo === null || hijo === undefined || hijo === false) continue;
      elemento.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
    }
    return elemento;
  }

  const ICONOS = {
    candado: ["M6 11h12v9H6z", "M8.5 11V8a3.5 3.5 0 0 1 7 0v3", "M12 14.5v2.5"],
    cerrar: ["M6 6l12 12", "M18 6 6 18"],
  };

  /** Icono SVG de trazo (usa el color del texto). nombre: "candado" | "cerrar". */
  function icono(nombre, tamano) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(tamano || 24));
    svg.setAttribute("height", String(tamano || 24));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    (ICONOS[nombre] || []).forEach((trazo) => {
      const ruta = document.createElementNS(ns, "path");
      ruta.setAttribute("d", trazo);
      svg.append(ruta);
    });
    return svg;
  }

  function vaciar(elemento) {
    while (elemento.firstChild) elemento.removeChild(elemento.firstChild);
  }

  function formatoDinero(valor) {
    return dinero.format(valor || 0);
  }

  /** Minusculas y sin acentos, para buscar sin distinguir "Anáhuac" de "anahuac". */
  function normalizar(texto) {
    return String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }

  let temporizadorAviso = null;
  function aviso(mensaje, tipo) {
    const contenedor = document.getElementById("avisos");
    vaciar(contenedor);
    const nodo = h("div", { class: "aviso-flotante" + (tipo === "error" ? " aviso-flotante--error" : "") }, mensaje);
    contenedor.append(nodo);
    // Como popover va en la capa superior y se ve incluso encima de un dialogo abierto (carrito, detalle).
    if (contenedor.showPopover) {
      try { contenedor.hidePopover(); } catch (e) { /* no estaba abierto */ }
      try { contenedor.showPopover(); } catch (e) { /* sin soporte */ }
    }
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => {
      vaciar(contenedor);
      if (contenedor.hidePopover) {
        try { contenedor.hidePopover(); } catch (e) { /* ya estaba cerrado */ }
      }
    }, 3500);
  }

  /** Aviso para invitados: ver el catalogo es libre, pero comprar requiere cuenta. */
  function pedirCuenta() {
    const existente = document.getElementById("aviso-cuenta");
    if (existente) existente.remove();

    const dialogo = h("dialog", { class: "modal modal--cuenta", id: "aviso-cuenta", "aria-labelledby": "aviso-cuenta-titulo" },
      h("div", { class: "cuenta" },
        h("div", { class: "cuenta__icono", "aria-hidden": "true" }, icono("candado", 28)),
        h("h2", { id: "aviso-cuenta-titulo" }, "Crea una cuenta para comprar"),
        h("p", {}, "Como invitado puedes ver y buscar productos. Para agregarlos al carrito y pagar necesitas una cuenta."),
        h("div", { class: "cuenta__acciones" },
          h("a", { class: "boton boton--primario", href: "registro.html" }, "Crear cuenta"),
          h("a", { class: "boton boton--secundario", href: "login.html" }, "Iniciar sesión"),
          h("button", { type: "button", class: "enlace-boton", onclick: () => dialogo.close() }, "Seguir explorando"))));

    dialogo.addEventListener("close", () => dialogo.remove());
    dialogo.addEventListener("click", (e) => { if (e.target === dialogo) dialogo.close(); });
    document.body.append(dialogo);
    dialogo.showModal();
  }

  /** Abre un dialogo modal con el contenido dado. Devuelve { dialogo, cerrar }. */
  function dialogo(contenido, clase) {
    const caja = h("dialog", { class: "modal " + (clase || "modal--admin") },
      h("button", { type: "button", class: "modal__cerrar", "aria-label": "Cerrar", onclick: () => caja.close() }, icono("cerrar", 20)),
      contenido);
    caja.addEventListener("close", () => caja.remove());
    caja.addEventListener("click", (e) => { if (e.target === caja) caja.close(); });
    document.body.append(caja);
    caja.showModal();
    return { dialogo: caja, cerrar: () => caja.close() };
  }

  /** Pregunta de confirmacion. Resuelve true si el usuario acepta. */
  function confirmar({ titulo, mensaje, aceptar, cancelar, peligro }) {
    return new Promise((resolver) => {
      // La respuesta se entrega al instante al pulsar; cerrar con X, Esc o fuera del cuadro cuenta como "no".
      const decidir = (valor) => { resolver(valor); caja.close(); };
      const { dialogo: caja } = dialogo(h("div", { class: "confirmar" },
        h("h2", {}, titulo),
        h("p", {}, mensaje),
        h("div", { class: "formulario-admin__acciones" },
          h("button", { type: "button", class: "boton boton--secundario", onclick: () => decidir(false) }, cancelar || "Cancelar"),
          h("button", { type: "button", class: "boton " + (peligro ? "boton--peligro" : "boton--primario"),
            onclick: () => decidir(true) }, aceptar || "Aceptar"))), "modal--admin modal--chico");
      caja.style.width = "min(440px, calc(100vw - 24px))";
      caja.addEventListener("close", () => resolver(false));
    });
  }

  // ----- Esqueletos de carga: bloques grises animados mientras llegan los datos -----

  function esqueletoLineas(cantidad, corto) {
    const lineas = [];
    for (let i = 0; i < cantidad; i++) {
      lineas.push(h("div", { class: "esq esq--linea" + (corto && i === cantidad - 1 ? " esq--corta" : "") }));
    }
    return lineas;
  }

  /** Tabla de relleno: cabecera y renglones grises. */
  function esqueletoTabla(filas, columnas) {
    const renglones = [];
    for (let i = 0; i < (filas || 6); i++) {
      const celdas = [];
      for (let c = 0; c < (columnas || 5); c++) {
        celdas.push(h("div", { class: "esq esq--linea" + (c === 0 ? "" : " esq--media") }));
      }
      renglones.push(h("div", { class: "esq-fila", style: "--columnas:" + (columnas || 5) }, celdas));
    }
    return h("div", { class: "tabla-caja esq-tabla", "aria-hidden": "true" }, renglones);
  }

  /** Cabecera de seccion de relleno (titulo y subtitulo). */
  function esqueletoCabecera() {
    return h("div", { class: "esq-cabecera", "aria-hidden": "true" },
      h("div", { class: "esq esq--titulo" }), h("div", { class: "esq esq--linea esq--media" }));
  }

  /** Tarjetas de relleno (pedidos, resumen). */
  function esqueletoTarjetas(cantidad) {
    const tarjetas = [];
    for (let i = 0; i < (cantidad || 3); i++) {
      tarjetas.push(h("div", { class: "esq-tarjeta" },
        h("div", { class: "esq esq--linea esq--media" }), h("div", { class: "esq esq--linea esq--corta" }),
        h("div", { class: "esq esq--barra" })));
    }
    return h("div", { class: "esq-lista", "aria-hidden": "true" }, tarjetas);
  }

  return { h, vaciar, formatoDinero, normalizar, aviso, pedirCuenta, icono, dialogo, confirmar,
    esqueletoLineas, esqueletoTabla, esqueletoCabecera, esqueletoTarjetas };
})();
