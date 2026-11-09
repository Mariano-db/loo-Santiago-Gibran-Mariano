/* Pedidos: seguimiento y cambio de estado. */
(() => {
  const { h, formatoDinero, aviso } = Ui;

  const ESTADOS = [
    ["PAGADO", "Pagado"], ["PREPARANDO", "En preparación"], ["LISTO_PARA_RECOGER", "Listo para recoger"],
    ["ENTREGADO", "Entregado"], ["CANCELADO", "Cancelado"],
  ];
  const METODOS = { TARJETA: "Tarjeta", TRANSFERENCIA: "Transferencia", PAYPAL: "PayPal", EFECTIVO: "Efectivo" };

  Admin.secciones.push({
    id: "pedidos",
    titulo: "Pedidos",
    permiso: "VER_VENTAS",
    async render(contenedor) {
      const estado = { pedidos: [], texto: "", estado: "", abiertos: new Set() };
      const zonaTabla = h("div", {});

      async function cargar() {
        estado.pedidos = await Api.get("/api/admin/pedidos");
        estado.pedidos.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || b.id - a.id);
        pintar();
      }

      function filtrados() {
        const buscado = Ui.normalizar(estado.texto.trim());
        return estado.pedidos.filter((p) => {
          if (estado.estado && p.estado !== estado.estado) return false;
          if (!buscado) return true;
          return Ui.normalizar("#" + p.id + " " + (p.clienteNombre || "") + " " + (p.referenciaPago || "")).includes(buscado);
        });
      }

      function detalle(p) {
        return h("tr", { class: "detalle-fila" },
          h("td", { colspan: "7" },
            h("ul", { class: "lineas" }, p.detalles.map((d) =>
              h("li", { class: "linea" },
                h("div", { class: "linea__info" },
                  h("p", { class: "linea__nombre" }, d.cantidad + " × " + d.nombre),
                  [d.color, d.talla].filter(Boolean).length
                    ? h("p", { class: "linea__detalle" }, [d.color, d.talla].filter(Boolean).join(" · ")) : null),
                h("strong", {}, formatoDinero(d.subtotal))))),
            h("p", { class: "pedido__pago" },
              "Subtotal " + formatoDinero(p.subtotal)
              + (p.descuento > 0 ? " · Cupón " + (p.cuponCodigo || "") + " −" + formatoDinero(p.descuento) : "")
              + " · Pago: " + (METODOS[p.metodoPago] || p.metodoPago) + (p.referenciaPago ? " (" + p.referenciaPago + ")" : ""))));
      }

      function selectorEstado(p) {
        if (p.estado === "CANCELADO" || p.estado === "DEVUELTO") return Admin.estadoPedido(p.estado);
        const opciones = ESTADOS.slice();
        if (!opciones.some(([valor]) => valor === p.estado)) opciones.unshift([p.estado, p.estado]);
        return h("select", { class: "estado-select", "aria-label": "Estado del pedido " + p.id,
          onchange: (e) => cambiarEstado(p, e.target) },
          opciones.map(([valor, texto]) => h("option", { value: valor, selected: valor === p.estado }, texto)));
      }

      async function cambiarEstado(pedido, select) {
        const nuevo = select.value;
        const anterior = pedido.estado;
        if (nuevo === "CANCELADO") {
          const si = await Admin.confirmar({
            titulo: "Cancelar pedido #" + pedido.id,
            mensaje: "Se repondrá el stock de los productos y el pedido no se podrá reactivar.",
            aceptar: "Cancelar pedido", peligro: true,
          });
          if (!si) { select.value = anterior; return; }
        }
        select.disabled = true;
        try {
          const actualizado = await Api.put("/api/admin/pedidos/" + pedido.id + "/estado", { estado: nuevo });
          Object.assign(pedido, actualizado);
          aviso("Pedido #" + pedido.id + " actualizado");
          pintar();
        } catch (error) {
          select.value = anterior;
          select.disabled = false;
          aviso(error.message, "error");
        }
      }

      function pintar() {
        Ui.vaciar(zonaTabla);
        zonaTabla.append(Admin.tabla([
          { titulo: "Pedido", celda: (p) => h("span", { class: "tabla__principal" }, "#" + p.id) },
          { titulo: "Fecha", clase: "nowrap", celda: (p) => Admin.fechaCorta(p.fecha) },
          { titulo: "Cliente", celda: (p) => p.clienteNombre || "—" },
          { titulo: "Pago", celda: (p) => METODOS[p.metodoPago] || p.metodoPago },
          { titulo: "Total", clase: "num", celda: (p) => formatoDinero(p.total) },
          { titulo: "Estado", celda: selectorEstado },
          { titulo: "", clase: "acciones", celda: (p) => h("button", { type: "button", class: "boton-chico",
              "aria-expanded": String(estado.abiertos.has(p.id)),
              onclick: () => { estado.abiertos.has(p.id) ? estado.abiertos.delete(p.id) : estado.abiertos.add(p.id); pintar(); } },
              estado.abiertos.has(p.id) ? "Ocultar" : "Detalle") },
        ], filtrados(), {
          vacio: estado.pedidos.length ? "Ningún pedido coincide con los filtros." : "Aún no hay pedidos.",
          despues: (p) => (estado.abiertos.has(p.id) ? detalle(p) : null),
        }));
      }

      contenedor.append(
        Admin.cabecera("Pedidos", "Da seguimiento a las compras y actualiza su estado."),
        h("div", { class: "filtros" },
          h("input", { type: "search", placeholder: "Buscar por número, cliente o referencia", "aria-label": "Buscar pedidos",
            oninput: (e) => { estado.texto = e.target.value; pintar(); } }),
          h("select", { "aria-label": "Filtrar por estado", onchange: (e) => { estado.estado = e.target.value; pintar(); } },
            h("option", { value: "" }, "Todos los estados"),
            ESTADOS.concat([["DEVUELTO", "Devuelto"]]).map(([valor, texto]) => h("option", { value: valor }, texto)))),
        zonaTabla);

      await cargar();
    },
  });
})();
