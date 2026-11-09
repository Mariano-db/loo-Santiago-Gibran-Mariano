/* Resumen: cifras clave segun los permisos de la cuenta. */
(() => {
  const { h, formatoDinero } = Ui;

  Admin.secciones.push({
    id: "resumen",
    titulo: "Resumen",
    permiso: null,
    async render(contenedor, ctx) {
      const puede = (p) => ctx.usuario.permisos.includes(p);
      const [productos, pedidos, cupones, usuarios, alertas, devoluciones] = await Promise.all([
        puede("GESTIONAR_PRODUCTOS") ? Api.get("/api/admin/productos") : null,
        puede("VER_VENTAS") ? Api.get("/api/admin/pedidos") : null,
        puede("GESTIONAR_CUPONES") ? Api.get("/api/admin/cupones") : null,
        puede("GESTIONAR_USUARIOS") ? Api.get("/api/admin/usuarios") : null,
        puede("GESTIONAR_PRODUCTOS") ? Api.get("/api/admin/alertas") : null,
        puede("VER_VENTAS") ? Api.get("/api/admin/devoluciones") : null,
      ]);

      const tarjetas = [];
      const paneles = [];

      if (pedidos) {
        const validos = pedidos.filter((p) => p.estado !== "CANCELADO");
        const ventas = validos.reduce((suma, p) => suma + p.total, 0);
        const porAtender = pedidos.filter((p) => p.estado === "PAGADO" || p.estado === "PREPARANDO").length;
        tarjetas.push(
          dato("Ventas", formatoDinero(ventas), validos.length + " pedidos sin cancelar"),
          dato("Pedidos por atender", String(porAtender), "Pagados o en preparación"));

        const conteo = {};
        pedidos.forEach((p) => { conteo[p.estado] = (conteo[p.estado] || 0) + 1; });
        const filas = Object.keys(conteo);
        paneles.push(h("section", { class: "panel-caja" },
          h("h2", {}, "Pedidos por estado"),
          filas.length
            ? h("ul", {}, filas.map((estado) => h("li", {}, Admin.estadoPedido(estado), h("strong", {}, String(conteo[estado])))))
            : h("p", { class: "vacio-chico" }, "Aún no hay pedidos.")));
      }

      if (productos) {
        const activos = productos.filter((p) => p.activo);
        const pocos = activos.filter((p) => p.stock <= 10).sort((a, b) => a.stock - b.stock);
        tarjetas.push(
          dato("Productos activos", String(activos.length), productos.length - activos.length + " desactivados"),
          dato("Con poco stock", String(pocos.length), "10 piezas o menos"));
        paneles.push(h("section", { class: "panel-caja" },
          h("h2", {}, "Poco stock"),
          pocos.length
            ? h("ul", {}, pocos.slice(0, 6).map((p) => h("li", {}, p.nombre,
                h("strong", {}, p.stock === 0 ? "Agotado" : p.stock + " pzas"))))
            : h("p", { class: "vacio-chico" }, "Todo el inventario tiene existencias suficientes.")));
      }

      if (alertas) {
        const pendientes = alertas.filter((a) => !a.atendida).length;
        tarjetas.push(dato("Alertas de stock", String(pendientes), pendientes === 0 ? "Todo en orden" : "Productos por reponer"));
      }
      if (devoluciones) {
        const pendientes = devoluciones.filter((d) => d.estado === "SOLICITADA").length;
        tarjetas.push(dato("Devoluciones por revisar", String(pendientes), devoluciones.length + " en total"));
      }
      if (cupones) {
        const vigentes = cupones.filter((c) => c.vigente).length;
        tarjetas.push(dato("Cupones vigentes", String(vigentes), cupones.length + " en total"));
      }
      if (usuarios) {
        const clientes = usuarios.filter((u) => u.rol === "CLIENTE").length;
        tarjetas.push(dato("Clientes", String(clientes), usuarios.length + " cuentas en total"));
      }

      contenedor.append(
        Admin.cabecera("Resumen", "Estado general de la tienda."),
        h("div", { class: "tarjetas" }, tarjetas),
        paneles.length ? h("div", { class: "paneles" }, paneles) : null);
    },
  });

  function dato(titulo, valor, nota) {
    return h("div", { class: "dato" },
      h("p", { class: "dato__titulo" }, titulo),
      h("p", { class: "dato__valor" }, valor),
      h("p", { class: "dato__nota" }, nota));
  }
})();
