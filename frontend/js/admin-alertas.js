/* Alertas de stock bajo (patron Observer: el inventario avisa cuando un producto baja del minimo). */
(() => {
  const { h, aviso } = Ui;

  Admin.secciones.push({
    id: "alertas",
    titulo: "Alertas de stock",
    permiso: "GESTIONAR_PRODUCTOS",
    async render(contenedor) {
      let alertas = await Api.get("/api/admin/alertas");
      const zona = h("div", {});
      const textoPendientes = h("p", { class: "resumen" });

      function pintar() {
        Ui.vaciar(zona);
        const pendientes = alertas.filter((a) => !a.atendida).length;
        zona.append(Admin.tabla([
          { titulo: "Producto", celda: (a) => h("div", {},
              h("span", { class: "tabla__principal" }, a.producto), h("span", { class: "tabla__secundario" }, a.sku || "")) },
          { titulo: "Stock", celda: (a) => h("span", {
              class: "insignia-estado insignia-estado--" + (a.atendida ? "neutro" : a.stock === 0 ? "mal" : "alerta") },
              a.stock === 0 ? "Agotado" : a.stock + " pzas") },
          { titulo: "Aviso", clase: "nowrap", celda: (a) => Admin.fechaCorta(a.fecha) },
          { titulo: "Estado", celda: (a) => a.atendida
              ? h("span", { class: "insignia-estado insignia-estado--neutro" }, "Atendida")
              : h("span", { class: "insignia-estado insignia-estado--alerta" }, "Pendiente") },
          { titulo: "", clase: "acciones", celda: (a) => h("div", {},
              a.atendida ? null : h("button", { type: "button", class: "boton-chico", onclick: () => atender(a) }, "Marcar atendida"), " ",
              h("a", { class: "boton-chico", href: "#productos", style: "text-decoration:none" }, "Ir a productos")) },
        ], alertas, {
          vacio: "Sin alertas: ningún producto ha bajado del mínimo.",
          claseFila: (a) => (a.atendida ? "inactivo" : ""),
        }));
        textoPendientes.textContent = pendientes === 0 ? "Todo en orden." : pendientes + " pendiente" + (pendientes === 1 ? "" : "s") + ".";
      }

      async function atender(alerta) {
        try {
          Object.assign(alerta, await Api.put("/api/admin/alertas/" + alerta.id, {}));
          aviso("Alerta marcada como atendida");
          pintar();
          if (Admin.refrescarInsignias) Admin.refrescarInsignias();
        } catch (error) {
          aviso(error.message, "error");
        }
      }

      contenedor.append(
        Admin.cabecera("Alertas de stock", "Se genera un aviso cuando un producto llega a 10 piezas o menos. Se cierra solo al reponerlo."),
        textoPendientes,
        zona);
      pintar();
    },
  });
})();
