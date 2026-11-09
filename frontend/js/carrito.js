/* Carrito de compras: estado del servidor + panel lateral. */
const Carrito = (() => {
  const { h, vaciar, formatoDinero, aviso } = Ui;

  const panel = document.getElementById("panel-carrito");
  const cuerpo = document.getElementById("carrito-cuerpo");
  const pie = document.getElementById("carrito-pie");
  const contador = document.getElementById("contador");
  const botonAbrir = document.getElementById("abrir-carrito");

  let estado = { items: [], articulos: 0, subtotal: 0, descuento: 0, total: 0, cupon: null };
  let ocupado = false;

  function aplicar(datos) {
    estado = datos;
    contador.textContent = String(estado.articulos);
    contador.hidden = estado.articulos === 0;
    botonAbrir.setAttribute("aria-label", "Abrir carrito (" + estado.articulos + " artículos)");
    pintar();
    document.dispatchEvent(new CustomEvent("carrito:cambio"));
  }

  async function ejecutar(accion) {
    if (ocupado) return false;
    ocupado = true;
    pintar();
    try {
      aplicar(await accion());
      return true;
    } catch (error) {
      aviso(error.message, "error");
      return false;
    } finally {
      ocupado = false;
      pintar();
    }
  }

  function cargar() {
    return ejecutar(() => Api.get("/api/carrito"));
  }

  function agregar(productoId, varianteId, cantidad) {
    if (Api.esInvitado()) {
      const detalle = document.getElementById("modal-producto");
      if (detalle && detalle.open) detalle.close();
      Ui.pedirCuenta();
      return Promise.resolve(false);
    }
    const cuerpoPeticion = { productoId, cantidad };
    if (varianteId !== null && varianteId !== undefined) cuerpoPeticion.varianteId = varianteId;
    return ejecutar(() => Api.post("/api/carrito/items", cuerpoPeticion));
  }

  function cantidadDe(productoId) {
    return estado.items.filter((i) => i.productoId === productoId).reduce((suma, i) => suma + i.cantidad, 0);
  }

  function abrir() {
    if (Api.esInvitado()) {
      Ui.pedirCuenta();
      return;
    }
    if (!panel.open) panel.showModal();
    pintar();
  }

  function cerrar() {
    if (panel.open) panel.close();
  }

  // ---------- Pintado ----------

  function descripcionItem(item) {
    return [item.color, item.talla].filter(Boolean).join(" · ");
  }

  function pintarItem(item) {
    const detalle = descripcionItem(item);
    return h("li", { class: "linea" },
      h("div", { class: "linea__info" },
        h("p", { class: "linea__nombre" }, item.nombre),
        detalle ? h("p", { class: "linea__detalle" }, detalle) : null,
        h("p", { class: "linea__detalle" }, formatoDinero(item.precioUnitario) + " c/u")),
      h("div", { class: "linea__acciones" },
        h("div", { class: "cantidad", role: "group", "aria-label": "Cantidad de " + item.nombre },
          h("button", { type: "button", "aria-label": "Quitar una pieza", disabled: ocupado,
            onclick: () => ejecutar(() => Api.put("/api/carrito/items/" + item.indice, { cantidad: item.cantidad - 1 })) }, "−"),
          h("output", { "aria-live": "polite" }, String(item.cantidad)),
          h("button", { type: "button", "aria-label": "Agregar una pieza", disabled: ocupado,
            onclick: () => ejecutar(() => Api.put("/api/carrito/items/" + item.indice, { cantidad: item.cantidad + 1 })) }, "+")),
        h("p", { class: "linea__subtotal" }, formatoDinero(item.subtotal)),
        h("button", { type: "button", class: "enlace-boton", disabled: ocupado,
          onclick: () => ejecutar(() => Api.del("/api/carrito/items/" + item.indice)) }, "Quitar")));
  }

  function pintarCupon() {
    if (estado.cupon) {
      return h("div", { class: "cupon cupon--aplicado" },
        h("span", {}, "Cupón ", h("strong", {}, estado.cupon.codigo), " aplicado"),
        h("button", { type: "button", class: "enlace-boton", disabled: ocupado,
          onclick: () => ejecutar(() => Api.del("/api/carrito/cupon")) }, "Quitar"));
    }
    const entrada = h("input", { id: "cupon-codigo", type: "text", placeholder: "Código de cupón", autocomplete: "off", "aria-label": "Código de cupón" });
    const aplicarCupon = () => {
      const codigo = entrada.value.trim();
      if (!codigo) { entrada.focus(); return; }
      ejecutar(() => Api.post("/api/carrito/cupon", { codigo }));
    };
    entrada.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); aplicarCupon(); } });
    return h("div", { class: "cupon" }, entrada,
      h("button", { type: "button", class: "boton boton--secundario boton--chico", disabled: ocupado, onclick: aplicarCupon }, "Aplicar"));
  }

  function pintar() {
    vaciar(cuerpo);
    vaciar(pie);

    if (estado.items.length === 0) {
      cuerpo.append(h("div", { class: "vacio" },
        h("p", { class: "vacio__titulo" }, "Tu carrito está vacío"),
        h("p", {}, "Agrega productos del catálogo para verlos aquí."),
        h("button", { type: "button", class: "boton boton--primario boton--chico", onclick: cerrar }, "Seguir comprando")));
      return;
    }

    cuerpo.append(h("ul", { class: "lineas" }, estado.items.map(pintarItem)));

    pie.append(
      pintarCupon(),
      h("dl", { class: "totales" },
        h("div", {}, h("dt", {}, "Subtotal"), h("dd", {}, formatoDinero(estado.subtotal))),
        estado.descuento > 0
          ? h("div", { class: "totales__descuento" }, h("dt", {}, "Descuento"), h("dd", {}, "−" + formatoDinero(estado.descuento)))
          : null,
        h("div", { class: "totales__total" }, h("dt", {}, "Total"), h("dd", {}, formatoDinero(estado.total)))),
      h("a", { class: "boton boton--primario", href: "checkout.html" }, "Finalizar compra"));
  }

  botonAbrir.addEventListener("click", abrir);
  panel.addEventListener("click", (e) => {
    if (e.target === panel || e.target.closest("[data-cerrar]")) cerrar();
  });

  return { cargar, agregar, cantidadDe, abrir, cerrar, get estado() { return estado; } };
})();
