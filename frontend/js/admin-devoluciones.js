/* Devoluciones: revision de las solicitudes de los clientes. */
(() => {
  const { h, formatoDinero, aviso } = Ui;

  const ESTADOS = {
    SOLICITADA: ["En revisión", "alerta"],
    APROBADA: ["Aprobada", "ok"],
    RECHAZADA: ["Rechazada", "mal"],
  };

  Admin.secciones.push({
    id: "devoluciones",
    titulo: "Devoluciones",
    permiso: "VER_VENTAS",
    async render(contenedor) {
      let devoluciones = await Api.get("/api/admin/devoluciones");
      let filtro = "";
      const zona = h("div", {});

      function resolver(devolucion, aprobar) {
        const piezas = devolucion.pedido ? devolucion.pedido.detalles.reduce((s, d) => s + d.cantidad, 0) : 0;
        const total = devolucion.pedido ? devolucion.pedido.total : 0;
        const campoComentario = h("textarea", { id: "comentario", name: "comentario",
          placeholder: aprobar ? "Comentario para el cliente (opcional)" : "Explica por qué se rechaza" });
        const error = h("p", { class: "campo__error", hidden: true });
        const boton = h("button", { type: "submit", class: "boton " + (aprobar ? "boton--primario" : "boton--peligro") },
          aprobar ? "Aprobar y reembolsar" : "Rechazar devolución");

        const formulario = h("form", { class: "formulario-admin", novalidate: true },
          h("h2", {}, (aprobar ? "Aprobar" : "Rechazar") + " devolución #" + devolucion.id),
          h("p", { class: "ayuda" }, "Pedido #" + devolucion.pedidoId + " de " + devolucion.clienteNombre + ". Motivo: “" + devolucion.motivo + "”."),
          aprobar
            ? h("p", { class: "aviso aviso--info" }, "Se reembolsarán " + formatoDinero(total) + " y se regresarán " + piezas + " pieza(s) al inventario.")
            : null,
          h("div", { class: "campo" }, h("label", { for: "comentario" }, aprobar ? "Comentario" : "Motivo del rechazo"), campoComentario, error),
          h("div", { class: "formulario-admin__acciones" },
            h("button", { type: "button", class: "boton boton--secundario", onclick: () => caja.cerrar() }, "Cancelar"), boton));
        const caja = Ui.dialogo(formulario);

        formulario.addEventListener("submit", async (e) => {
          e.preventDefault();
          const comentario = campoComentario.value.trim();
          if (!aprobar && comentario.length < 3) {
            error.textContent = "Escribe el motivo del rechazo.";
            error.hidden = false;
            campoComentario.focus();
            return;
          }
          boton.disabled = true;
          try {
            await Api.put("/api/admin/devoluciones/" + devolucion.id, { estado: aprobar ? "APROBADA" : "RECHAZADA", comentario });
            caja.cerrar();
            aviso(aprobar ? "Devolución aprobada: stock repuesto" : "Devolución rechazada");
            devoluciones = await Api.get("/api/admin/devoluciones");
            pintar();
            if (Admin.refrescarInsignias) Admin.refrescarInsignias();
          } catch (err) {
            boton.disabled = false;
            error.textContent = err.message;
            error.hidden = false;
          }
        });
      }

      function pintar() {
        const filas = devoluciones.filter((d) => !filtro || d.estado === filtro);
        Ui.vaciar(zona);
        zona.append(Admin.tabla([
          { titulo: "Devolución", celda: (d) => h("span", { class: "tabla__principal" }, "#" + d.id) },
          { titulo: "Pedido", celda: (d) => "#" + d.pedidoId },
          { titulo: "Cliente", celda: (d) => d.clienteNombre || "—" },
          { titulo: "Motivo", celda: (d) => h("span", { style: "display:block;max-width:260px" }, d.motivo,
              d.comentario ? h("span", { class: "tabla__secundario" }, "Respuesta: " + d.comentario) : null) },
          { titulo: "Fecha", clase: "nowrap", celda: (d) => Admin.fechaCorta(d.fecha) },
          { titulo: "Reembolso", clase: "num", celda: (d) => d.estado === "APROBADA" ? formatoDinero(d.montoReembolsado) : "—" },
          { titulo: "Estado", celda: (d) => {
              const [texto, tono] = ESTADOS[d.estado] || [d.estado, "neutro"];
              return h("span", { class: "insignia-estado insignia-estado--" + tono }, texto);
            } },
          { titulo: "", clase: "acciones", celda: (d) => d.estado !== "SOLICITADA" ? "" : h("div", {},
              h("button", { type: "button", class: "boton-chico", onclick: () => resolver(d, true) }, "Aprobar"), " ",
              h("button", { type: "button", class: "boton-chico boton-chico--peligro", onclick: () => resolver(d, false) }, "Rechazar")) },
        ], filas, { vacio: devoluciones.length ? "Ninguna devolución con ese estado." : "Aún no hay solicitudes de devolución." }));
      }

      contenedor.append(
        Admin.cabecera("Devoluciones", "Solicitudes de clientes sobre pedidos entregados (hasta 30 días). Al aprobar, el stock se repone y se reembolsa el total."),
        h("div", { class: "filtros" },
          h("select", { "aria-label": "Filtrar por estado", onchange: (e) => { filtro = e.target.value; pintar(); } },
            h("option", { value: "" }, "Todas"), h("option", { value: "SOLICITADA" }, "En revisión"),
            h("option", { value: "APROBADA" }, "Aprobadas"), h("option", { value: "RECHAZADA" }, "Rechazadas"))),
        zona);
      pintar();
    },
  });
})();
