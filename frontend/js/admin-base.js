/* Piezas compartidas del panel de administrador: secciones, dialogos, tablas y formularios. */
const Admin = (() => {
  const { h, vaciar } = Ui;

  const secciones = [];

  const dialogo = Ui.dialogo;
  const confirmar = Ui.confirmar;

  /**
   * Tabla simple.
   * columnas: [{ titulo, clase, celda: (fila) => Node|string }]
   * opciones: { vacio, claseFila: (fila) => string, despues: (fila) => Node|null }
   */
  function tabla(columnas, filas, opciones) {
    const op = opciones || {};
    if (filas.length === 0) {
      return h("div", { class: "tabla-caja" }, h("p", { class: "tabla__vacio" }, op.vacio || "Sin resultados."));
    }
    const cuerpo = h("tbody", {});
    filas.forEach((fila) => {
      cuerpo.append(h("tr", { class: op.claseFila ? op.claseFila(fila) : "" },
        columnas.map((c) => h("td", { class: c.clase || "" }, c.celda(fila)))));
      const extra = op.despues ? op.despues(fila) : null;
      if (extra) cuerpo.append(extra);
    });
    return h("div", { class: "tabla-caja" },
      h("div", { class: "tabla-scroll" },
        h("table", { class: "tabla" },
          h("thead", {}, h("tr", {}, columnas.map((c) => h("th", { class: c.clase || "", scope: "col" }, c.titulo)))),
          cuerpo)));
  }

  /** Campo de formulario con etiqueta y mensaje de error. */
  function campo(id, etiqueta, atributos, ayuda) {
    return h("div", { class: "campo" },
      h("label", { for: id }, etiqueta),
      h("input", Object.assign({ id, name: id }, atributos || {})),
      ayuda ? h("p", { class: "ayuda" }, ayuda) : null,
      h("p", { class: "campo__error", id: "error-" + id, hidden: true }));
  }

  function errorCampo(id, mensaje) {
    const entrada = document.getElementById(id);
    const texto = document.getElementById("error-" + id);
    if (!entrada || !texto) return;
    if (mensaje) {
      entrada.setAttribute("aria-invalid", "true");
      texto.textContent = mensaje;
      texto.hidden = false;
    } else {
      entrada.removeAttribute("aria-invalid");
      texto.textContent = "";
      texto.hidden = true;
    }
  }

  function limpiarErrores(formulario) {
    formulario.querySelectorAll('[aria-invalid="true"]').forEach((e) => e.removeAttribute("aria-invalid"));
    formulario.querySelectorAll(".campo__error").forEach((e) => { e.hidden = true; e.textContent = ""; });
    const aviso = formulario.querySelector(".aviso");
    if (aviso) aviso.hidden = true;
  }

  function avisoFormulario(formulario, mensaje) {
    const aviso = formulario.querySelector(".aviso");
    aviso.textContent = mensaje;
    aviso.hidden = false;
    aviso.scrollIntoView({ block: "nearest" });
  }

  /** Ejecuta una accion asincrona deshabilitando el boton mientras tanto. */
  async function conBoton(boton, textoOcupado, accion) {
    const original = boton.textContent;
    boton.disabled = true;
    boton.textContent = textoOcupado;
    try {
      return await accion();
    } finally {
      boton.disabled = false;
      boton.textContent = original;
    }
  }

  function estadoPedido(estado) {
    const mapa = {
      PENDIENTE: ["Pendiente", "alerta"], PAGADO: ["Pagado", "neutro"], PREPARANDO: ["En preparación", "alerta"],
      LISTO_PARA_RECOGER: ["Listo para recoger", "ok"], ENTREGADO: ["Entregado", "ok"], CANCELADO: ["Cancelado", "mal"],
      DEVUELTO: ["Devuelto", "mal"],
    };
    const [texto, tono] = mapa[estado] || [estado, "neutro"];
    return h("span", { class: "insignia-estado insignia-estado--" + tono }, texto);
  }

  function fechaCorta(iso) {
    if (!iso) return "";
    const f = new Date(iso);
    return Number.isNaN(f.getTime()) ? "" : f.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
  }

  function cabecera(titulo, descripcion, acciones) {
    return h("div", { class: "seccion__cabecera" },
      h("div", {}, h("h1", {}, titulo), descripcion ? h("p", {}, descripcion) : null),
      acciones ? h("div", { class: "seccion__acciones" }, acciones) : null);
  }

  return { secciones, dialogo, confirmar, tabla, campo, errorCampo, limpiarErrores, avisoFormulario, conBoton, estadoPedido, fechaCorta, cabecera, h, vaciar };
})();
