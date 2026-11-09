/* Historial de compras del cliente registrado. */
(() => {
  const { h, vaciar, formatoDinero } = Ui;
  const contenido = document.getElementById("contenido");

  const ETIQUETAS = {
    PENDIENTE: "Pendiente de pago",
    PAGADO: "Pagado",
    PREPARANDO: "En preparación",
    LISTO_PARA_RECOGER: "Listo para recoger",
    ENTREGADO: "Entregado",
    CANCELADO: "Cancelado",
    DEVUELTO: "Devuelto",
  };
  const PLAZO_DEVOLUCION_DIAS = 30;
  const PASOS = [
    { estado: "PAGADO", etiqueta: "Pagado" },
    { estado: "PREPARANDO", etiqueta: "Preparando" },
    { estado: "LISTO_PARA_RECOGER", etiqueta: "Listo" },
    { estado: "ENTREGADO", etiqueta: "Entregado" },
  ];
  const METODOS = { TARJETA: "Tarjeta", TRANSFERENCIA: "Transferencia", PAYPAL: "PayPal", EFECTIVO: "Efectivo" };

  function mensaje(titulo, texto, acciones) {
    vaciar(contenido);
    contenido.append(h("div", { class: "vacio vacio--rejilla" },
      h("p", { class: "vacio__titulo" }, titulo),
      h("p", {}, texto),
      acciones));
  }

  function enlace(texto, href, primario) {
    return h("a", { class: "boton boton--chico " + (primario ? "boton--primario" : "boton--secundario"), href, style: "width:auto;margin:4px" }, texto);
  }

  function fechaLegible(iso) {
    if (!iso) return "";
    const fecha = new Date(iso);
    return Number.isNaN(fecha.getTime()) ? "" : fecha.toLocaleString("es-MX", { dateStyle: "long", timeStyle: "short" });
  }

  function progreso(pedido) {
    if (pedido.estado === "CANCELADO") {
      return h("p", { class: "pedido__cancelado" }, "Este pedido fue cancelado.");
    }
    if (pedido.estado === "DEVUELTO") {
      return h("p", { class: "pedido__cancelado" }, "Este pedido fue devuelto y reembolsado.");
    }
    const actual = PASOS.findIndex((p) => p.estado === pedido.estado);
    return h("ol", { class: "progreso", "aria-label": "Avance del pedido" }, PASOS.map((paso, i) =>
      h("li", { class: i <= actual ? "hecho" : "", "aria-current": i === actual ? "step" : null }, paso.etiqueta)));
  }

  function dentroDelPlazo(pedido) {
    const fecha = new Date(pedido.fecha);
    return !Number.isNaN(fecha.getTime()) && (Date.now() - fecha.getTime()) / 86400000 <= PLAZO_DEVOLUCION_DIAS;
  }

  async function cancelar(pedido, recargar) {
    const si = await Ui.confirmar({
      titulo: "Cancelar pedido #" + pedido.id,
      mensaje: "Se cancelará tu pedido y los productos regresarán al inventario. Esta acción no se puede deshacer.",
      aceptar: "Sí, cancelar pedido", cancelar: "No, conservarlo", peligro: true,
    });
    if (!si) return;
    try {
      await Api.post("/api/pedidos/" + pedido.id + "/cancelar");
      Ui.aviso("Pedido #" + pedido.id + " cancelado");
      await recargar();
    } catch (error) {
      Ui.aviso(error.message, "error");
    }
  }

  function solicitarDevolucion(pedido, recargar) {
    const motivo = h("textarea", { id: "motivo", name: "motivo", placeholder: "Cuéntanos qué pasó con tu pedido", maxlength: "300" });
    const error = h("p", { class: "campo__error", hidden: true });
    const enviar = h("button", { type: "submit", class: "boton boton--primario" }, "Enviar solicitud");
    const formulario = h("form", { class: "formulario-admin", novalidate: true },
      h("h2", {}, "Solicitar devolución del pedido #" + pedido.id),
      h("p", { class: "ayuda" }, "Revisaremos tu solicitud. Si se aprueba, te reembolsamos " + formatoDinero(pedido.total) + "."),
      h("div", { class: "campo" }, h("label", { for: "motivo" }, "Motivo"), motivo, error),
      h("div", { class: "formulario-admin__acciones" },
        h("button", { type: "button", class: "boton boton--secundario", onclick: () => caja.cerrar() }, "Cancelar"), enviar));
    const caja = Ui.dialogo(formulario);
    formulario.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (motivo.value.trim().length < 5) {
        error.textContent = "Cuéntanos el motivo (al menos 5 caracteres).";
        error.hidden = false;
        motivo.focus();
        return;
      }
      enviar.disabled = true;
      try {
        await Api.post("/api/pedidos/" + pedido.id + "/devolucion", { motivo: motivo.value.trim() });
        caja.cerrar();
        Ui.aviso("Solicitud enviada");
        await recargar();
      } catch (err) {
        enviar.disabled = false;
        error.textContent = err.message;
        error.hidden = false;
      }
    });
    motivo.focus();
  }

  function estadoDevolucion(devolucion) {
    const base = "Devolución " + (devolucion.estado === "SOLICITADA" ? "solicitada: en revisión"
      : devolucion.estado === "APROBADA" ? "aprobada: reembolso de " + formatoDinero(devolucion.montoReembolsado)
      : "rechazada");
    const comentario = devolucion.comentario ? " · " + devolucion.comentario : "";
    return h("p", { class: "pedido__aviso pedido__aviso--" + devolucion.estado }, base + comentario);
  }

  function acciones(pedido, devolucion, recargar) {
    const botones = [];
    if (pedido.estado === "PAGADO" || pedido.estado === "PENDIENTE") {
      botones.push(h("button", { type: "button", class: "boton-chico boton-chico--peligro",
        onclick: () => cancelar(pedido, recargar) }, "Cancelar pedido"));
    }
    const activa = devolucion && devolucion.estado !== "RECHAZADA";
    if (pedido.estado === "ENTREGADO" && !activa && dentroDelPlazo(pedido)) {
      botones.push(h("button", { type: "button", class: "boton-chico",
        onclick: () => solicitarDevolucion(pedido, recargar) }, "Solicitar devolución"));
    }
    return h("div", { class: "pedido__acciones" }, devolucion ? estadoDevolucion(devolucion) : null, botones);
  }

  function tarjetaPedido(pedido, abierto, devolucion, recargar) {
    const articulos = pedido.detalles.reduce((suma, d) => suma + d.cantidad, 0);
    const resumenArticulos = articulos === 1 ? "1 artículo" : articulos + " artículos";

    const pago = [METODOS[pedido.metodoPago] || pedido.metodoPago, pedido.referenciaPago].filter(Boolean).join(" · ");

    return h("li", { class: "pedido" },
      h("div", { class: "pedido__cabecera" },
        h("div", {},
          h("h2", { class: "pedido__titulo" }, "Pedido #" + pedido.id, " ",
            h("span", { class: "estado estado--" + pedido.estado }, ETIQUETAS[pedido.estado] || pedido.estado)),
          h("p", { class: "pedido__fecha" }, fechaLegible(pedido.fecha) + " · " + resumenArticulos)),
        h("p", { class: "pedido__total" }, formatoDinero(pedido.total))),
      progreso(pedido),
      acciones(pedido, devolucion, recargar),
      h("details", { class: "pedido__detalle", open: abierto },
        h("summary", {}, "Ver detalle"),
        h("div", { class: "pedido__cuerpo" },
          h("ul", { class: "lineas" }, pedido.detalles.map((d) =>
            h("li", { class: "linea" },
              h("div", { class: "linea__info" },
                h("p", { class: "linea__nombre" }, d.cantidad + " × " + d.nombre),
                [d.color, d.talla].filter(Boolean).length
                  ? h("p", { class: "linea__detalle" }, [d.color, d.talla].filter(Boolean).join(" · ")) : null),
              h("strong", {}, formatoDinero(d.subtotal))))),
          h("dl", { class: "totales" },
            h("div", {}, h("dt", {}, "Subtotal"), h("dd", {}, formatoDinero(pedido.subtotal))),
            pedido.descuento > 0
              ? h("div", { class: "totales__descuento" },
                  h("dt", {}, "Cupón " + (pedido.cuponCodigo || "")), h("dd", {}, "−" + formatoDinero(pedido.descuento)))
              : null,
            h("div", { class: "totales__total" }, h("dt", {}, "Total"), h("dd", {}, formatoDinero(pedido.total)))),
          pago ? h("p", { class: "pedido__pago" }, "Pago: " + pago) : null)));
  }

  async function iniciar() {
    Api.alNoAutorizado(() => {
      Api.limpiarSesion();
      window.location.replace("login.html");
    });

    const usuario = await Api.sesionVigente();
    if (!usuario) {
      window.location.replace("login.html");
      return;
    }

    const registrado = usuario.rol === "CLIENTE" && usuario.tipo === "REGISTRADO";
    if (!registrado) {
      const invitado = usuario.rol === "INVITADO" || usuario.tipo === "INVITADO";
      mensaje(invitado ? "Inicia sesión para ver tus pedidos" : "Esta cuenta no tiene pedidos",
        invitado
          ? "Los invitados no tienen historial de compras. Crea una cuenta o inicia sesión para guardar tus pedidos."
          : "Solo las cuentas de cliente realizan compras. Los pedidos de todos los clientes se administran desde el panel de administrador.",
        h("div", {}, invitado ? enlace("Iniciar sesión", "login.html", true) : null, enlace("Volver a la tienda", "dashboard.html", !invitado)));
      return;
    }

    vaciar(contenido);
    contenido.append(Ui.esqueletoCabecera(), Ui.esqueletoTarjetas(3));

    async function cargar() {
      let pedidos;
      let devoluciones;
      try {
        [pedidos, devoluciones] = await Promise.all([Api.get("/api/pedidos"), Api.get("/api/devoluciones")]);
      } catch (error) {
        mensaje("No se pudieron cargar tus pedidos", error.message,
          h("div", {}, h("button", { type: "button", class: "boton boton--primario boton--chico", style: "width:auto", onclick: () => location.reload() }, "Reintentar")));
        return;
      }

      document.title = "Mis pedidos (" + pedidos.length + ") · A-Store Anáhuac Cancún";
      if (pedidos.length === 0) {
        mensaje("Aún no tienes pedidos", "Cuando compres algo, aparecerá aquí con su estado.", enlace("Ir a la tienda", "dashboard.html", true));
        return;
      }

      // La devolucion mas reciente de cada pedido es la que se muestra
      const porPedido = {};
      devoluciones.sort((a, b) => a.id - b.id).forEach((d) => { porPedido[d.pedidoId] = d; });

      pedidos.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || b.id - a.id);
      vaciar(contenido);
      contenido.append(
        h("h1", {}, "Mis pedidos"),
        h("ul", { class: "pedidos__lista" }, pedidos.map((p, i) => tarjetaPedido(p, i === 0, porPedido[p.id], cargar))));
    }

    await cargar();
  }

  iniciar();
})();
