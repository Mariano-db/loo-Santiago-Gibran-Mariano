/* Pantalla principal de la tienda: catalogo, busqueda, detalle de producto y menu de usuario. */
(() => {
  const { h, vaciar, formatoDinero, normalizar, aviso } = Ui;

  const ORDEN_TALLAS = ["XS", "S", "M", "L", "XL", "XXL"];
  const PIEZAS_POCAS = 10;

  const estado = {
    usuario: null,
    productos: [],
    categorias: [],
    categoriaActiva: null,
    busqueda: "",
    orden: "relevancia",
  };

  const elementos = {
    rejilla: document.getElementById("productos"),
    categorias: document.getElementById("categorias"),
    resumen: document.getElementById("resumen"),
    orden: document.getElementById("orden"),
    buscar: document.getElementById("buscar"),
    modal: document.getElementById("modal-producto"),
    modalContenido: document.getElementById("modal-contenido"),
  };

  // ---------- Sesion y menu de usuario ----------

  function esInvitado(usuario) {
    return usuario.tipo === "INVITADO" || usuario.rol === "INVITADO";
  }

  function configurarUsuario(usuario) {
    const nombre = usuario.nombre || "Usuario";
    document.getElementById("avatar").textContent = nombre.trim().charAt(0).toUpperCase();
    document.getElementById("nombre-usuario").textContent = nombre;
    document.getElementById("menu-nombre").textContent = nombre;

    const detalle = esInvitado(usuario)
      ? "Navegando como invitado"
      : usuario.rol === "ADMINISTRADOR" ? "Administrador · " + usuario.email
      : usuario.rol === "VENDEDOR" ? "Vendedor · " + usuario.email
      : usuario.email;
    document.getElementById("menu-detalle").textContent = detalle;

    document.getElementById("banner-invitado").hidden = !esInvitado(usuario);
    document.getElementById("enlace-admin").hidden = !(usuario.permisos && usuario.permisos.length > 0);
    document.getElementById("enlace-pedidos").hidden = !(usuario.rol === "CLIENTE" && usuario.tipo === "REGISTRADO");

    const accion = document.getElementById("accion-sesion");
    accion.textContent = esInvitado(usuario) ? "Iniciar sesión o crear cuenta" : "Cerrar sesión";
    accion.addEventListener("click", cerrarSesion);
  }

  async function cerrarSesion() {
    try { await Api.post("/api/logout"); } catch (e) { /* la sesion ya no existia */ }
    Api.limpiarSesion();
    window.location.replace("login.html");
  }

  function configurarMenuUsuario() {
    const boton = document.getElementById("boton-usuario");
    const menu = document.getElementById("menu-usuario");

    function alternar(abrir) {
      menu.hidden = !abrir;
      boton.setAttribute("aria-expanded", String(abrir));
    }

    boton.addEventListener("click", (e) => {
      e.stopPropagation();
      alternar(menu.hidden);
    });
    document.addEventListener("click", (e) => {
      if (!menu.hidden && !menu.contains(e.target)) alternar(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) {
        alternar(false);
        boton.focus();
      }
    });
  }

  // ---------- Catalogo ----------

  function productosFiltrados() {
    const buscado = normalizar(estado.busqueda.trim());
    let lista = estado.productos.filter((p) => {
      if (estado.categoriaActiva !== null && (!p.categoria || p.categoria.id !== estado.categoriaActiva)) return false;
      if (!buscado) return true;
      const pajar = normalizar([p.nombre, p.descripcion, p.sku, p.categoria && p.categoria.nombre].join(" "));
      return pajar.includes(buscado);
    });

    if (estado.orden === "precio-asc") lista = lista.slice().sort((a, b) => a.precio - b.precio);
    else if (estado.orden === "precio-desc") lista = lista.slice().sort((a, b) => b.precio - a.precio);
    else if (estado.orden === "nombre") lista = lista.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    return lista;
  }

  function pintarCategorias() {
    vaciar(elementos.categorias);
    const cuenta = (id) => estado.productos.filter((p) => p.categoria && p.categoria.id === id).length;
    const opciones = [{ id: null, nombre: "Todo", total: estado.productos.length }]
      .concat(estado.categorias.map((c) => ({ id: c.id, nombre: c.nombre, total: cuenta(c.id) })).filter((c) => c.total > 0));

    opciones.forEach((opcion) => {
      const activa = estado.categoriaActiva === opcion.id;
      elementos.categorias.append(h("button", {
        type: "button",
        class: "chip" + (activa ? " chip--activo" : ""),
        "aria-pressed": String(activa),
        onclick: () => { estado.categoriaActiva = opcion.id; pintarCategorias(); pintarProductos(); },
      }, opcion.nombre, h("span", { class: "chip__total" }, String(opcion.total))));
    });
  }

  function etiquetaStock(producto) {
    if (!producto.disponible) return h("span", { class: "etiqueta etiqueta--agotado" }, "Agotado");
    if (producto.stock <= PIEZAS_POCAS) return h("span", { class: "etiqueta etiqueta--pocas" }, "Quedan " + producto.stock);
    return null;
  }

  /** Espacio para la foto del producto. Si no hay imagen (o no carga) queda en blanco. */
  function espacioImagen(producto, clase) {
    const contenedor = h("div", { class: "imagen " + (clase || "") });
    if (producto.imagen) {
      const imagen = h("img", { src: producto.imagen, alt: "", loading: "lazy" });
      imagen.addEventListener("error", () => imagen.remove());
      contenedor.append(imagen);
    }
    return contenedor;
  }

  function tarjetaProducto(producto) {
    const tieneVariantes = producto.variantes.length > 0;
    const accion = tieneVariantes
      ? h("button", { type: "button", class: "boton boton--secundario boton--chico", disabled: !producto.disponible,
          onclick: () => abrirDetalle(producto) }, "Elegir opciones")
      : h("button", { type: "button", class: "boton boton--primario boton--chico", disabled: !producto.disponible,
          onclick: async () => {
            if (await Carrito.agregar(producto.id, null, 1)) aviso(producto.nombre + " agregado al carrito");
          } }, "Agregar");

    return h("article", { class: "producto" },
      h("button", { type: "button", class: "producto__abrir", onclick: () => abrirDetalle(producto), "aria-label": "Ver detalle de " + producto.nombre },
        espacioImagen(producto), etiquetaStock(producto)),
      h("div", { class: "producto__cuerpo" },
        h("p", { class: "producto__categoria" }, producto.categoria ? producto.categoria.nombre : ""),
        h("h3", { class: "producto__nombre" }, producto.nombre),
        h("p", { class: "producto__precio" }, formatoDinero(producto.precio)),
        accion));
  }

  function pintarProductos() {
    const lista = productosFiltrados();
    vaciar(elementos.rejilla);

    const texto = lista.length === 1 ? "1 producto" : lista.length + " productos";
    elementos.resumen.textContent = estado.busqueda.trim() ? texto + " para “" + estado.busqueda.trim() + "”" : texto;

    if (lista.length === 0) {
      elementos.rejilla.append(h("div", { class: "vacio vacio--rejilla" },
        h("p", { class: "vacio__titulo" }, "No encontramos productos"),
        h("p", {}, "Prueba con otra búsqueda o categoría."),
        h("button", { type: "button", class: "boton boton--secundario boton--chico", onclick: limpiarFiltros }, "Ver todo")));
      return;
    }
    lista.forEach((p) => elementos.rejilla.append(tarjetaProducto(p)));
  }

  function limpiarFiltros() {
    estado.categoriaActiva = null;
    estado.busqueda = "";
    elementos.buscar.value = "";
    pintarCategorias();
    pintarProductos();
  }

  function esqueleto() {
    vaciar(elementos.rejilla);
    for (let i = 0; i < 8; i++) {
      elementos.rejilla.append(h("div", { class: "producto producto--cargando", "aria-hidden": "true" },
        h("div", { class: "imagen" }), h("div", { class: "producto__cuerpo" }, h("p", { class: "linea-falsa" }), h("p", { class: "linea-falsa linea-falsa--corta" }))));
    }
  }

  async function cargarCatalogo() {
    esqueleto();
    elementos.resumen.textContent = "Cargando catálogo…";
    try {
      const [productos, categorias] = await Promise.all([Api.get("/api/productos"), Api.get("/api/categorias")]);
      estado.productos = productos;
      estado.categorias = categorias;
      pintarCategorias();
      pintarProductos();
    } catch (error) {
      vaciar(elementos.rejilla);
      elementos.resumen.textContent = "";
      elementos.rejilla.append(h("div", { class: "vacio vacio--rejilla" },
        h("p", { class: "vacio__titulo" }, "No se pudo cargar el catálogo"),
        h("p", {}, error.message),
        h("button", { type: "button", class: "boton boton--primario boton--chico", onclick: cargarCatalogo }, "Reintentar")));
    }
  }

  // ---------- Detalle de producto ----------

  function ordenarTallas(tallas) {
    return tallas.slice().sort((a, b) => {
      const ia = ORDEN_TALLAS.indexOf(a), ib = ORDEN_TALLAS.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, "es");
    });
  }

  function abrirDetalle(producto) {
    const colores = [...new Set(producto.variantes.map((v) => v.color).filter(Boolean))];
    const tallas = ordenarTallas([...new Set(producto.variantes.map((v) => v.talla).filter(Boolean))]);
    const seleccion = { color: colores.length ? colores[0] : null, talla: null, cantidad: 1 };

    function varianteElegida() {
      if (producto.variantes.length === 0) return null;
      if (tallas.length && !seleccion.talla) return null;
      return producto.variantes.find((v) =>
        (colores.length === 0 || v.color === seleccion.color) && (tallas.length === 0 || v.talla === seleccion.talla)) || null;
    }

    /** La foto cambia con el color elegido (cada color tiene la suya); si no hay, la del producto. */
    function imagenActual() {
      if (seleccion.color) {
        const deColor = producto.variantes.find((v) => v.color === seleccion.color && v.imagen);
        if (deColor) return deColor.imagen;
      }
      return producto.imagen;
    }

    function piezasDisponibles() {
      return Math.max(0, producto.stock - Carrito.cantidadDe(producto.id));
    }

    function pintar() {
      const variante = varianteElegida();
      const necesitaVariante = producto.variantes.length > 0;
      const disponibles = piezasDisponibles();
      seleccion.cantidad = Math.min(Math.max(1, seleccion.cantidad), Math.max(1, disponibles));
      const precio = variante ? variante.precioVenta : producto.precio;

      const bloquesOpciones = [];
      if (colores.length) {
        bloquesOpciones.push(h("fieldset", { class: "opciones" },
          h("legend", {}, "Color", seleccion.color ? h("span", { class: "opciones__actual" }, seleccion.color) : null),
          h("div", { class: "opciones__lista" }, colores.map((color) =>
            h("button", { type: "button", class: "opcion" + (seleccion.color === color ? " opcion--activa" : ""),
              "aria-pressed": String(seleccion.color === color),
              onclick: () => { seleccion.color = color; pintar(); } }, color)))));
      }
      if (tallas.length) {
        bloquesOpciones.push(h("fieldset", { class: "opciones" },
          h("legend", {}, "Talla", seleccion.talla ? h("span", { class: "opciones__actual" }, seleccion.talla) : null),
          h("div", { class: "opciones__lista" }, tallas.map((talla) =>
            h("button", { type: "button", class: "opcion opcion--talla" + (seleccion.talla === talla ? " opcion--activa" : ""),
              "aria-pressed": String(seleccion.talla === talla),
              onclick: () => { seleccion.talla = talla; pintar(); } }, talla)))));
      }

      let textoBoton = "Agregar al carrito";
      let deshabilitado = false;
      if (!producto.disponible || producto.stock <= 0) { textoBoton = "Agotado"; deshabilitado = true; }
      else if (disponibles === 0) { textoBoton = "Ya tienes todas las piezas"; deshabilitado = true; }
      else if (necesitaVariante && !variante) { textoBoton = "Elige una talla"; deshabilitado = true; }

      const stockTexto = producto.stock <= PIEZAS_POCAS && producto.stock > 0
        ? "Quedan " + producto.stock + " piezas"
        : producto.stock > 0 ? "Disponible" : "Sin existencias";

      vaciar(elementos.modalContenido);
      elementos.modalContenido.append(
        espacioImagen({ imagen: imagenActual() }, "imagen--grande"),
        h("div", { class: "detalle" },
          h("p", { class: "producto__categoria" }, producto.categoria ? producto.categoria.nombre : ""),
          h("h2", { id: "modal-titulo" }, producto.nombre),
          h("p", { class: "detalle__precio" }, formatoDinero(precio)),
          h("p", { class: "detalle__descripcion" }, producto.descripcion || ""),
          producto.capacidad ? h("p", { class: "detalle__dato" }, h("strong", {}, "Capacidad: "), producto.capacidad) : null,
          bloquesOpciones,
          h("p", { class: "detalle__stock" }, stockTexto),
          h("div", { class: "detalle__compra" },
            h("div", { class: "cantidad cantidad--grande", role: "group", "aria-label": "Cantidad" },
              h("button", { type: "button", "aria-label": "Quitar una pieza", disabled: deshabilitado || seleccion.cantidad <= 1,
                onclick: () => { seleccion.cantidad--; pintar(); } }, "−"),
              h("output", {}, String(seleccion.cantidad)),
              h("button", { type: "button", "aria-label": "Agregar una pieza", disabled: deshabilitado || seleccion.cantidad >= disponibles,
                onclick: () => { seleccion.cantidad++; pintar(); } }, "+")),
            h("button", { type: "button", class: "boton boton--primario", disabled: deshabilitado,
              onclick: async () => {
                const ok = await Carrito.agregar(producto.id, variante ? variante.id : null, seleccion.cantidad);
                if (ok) {
                  elementos.modal.close();
                  aviso(producto.nombre + " agregado al carrito");
                }
              } }, textoBoton))));
    }

    pintar();
    if (!elementos.modal.open) elementos.modal.showModal();
  }

  // ---------- Arranque ----------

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
    estado.usuario = usuario;
    configurarUsuario(usuario);
    configurarMenuUsuario();

    document.getElementById("formulario-busqueda").addEventListener("submit", (e) => e.preventDefault());
    let temporizador = null;
    elementos.buscar.addEventListener("input", () => {
      clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        estado.busqueda = elementos.buscar.value;
        pintarProductos();
      }, 200);
    });
    elementos.orden.addEventListener("change", () => {
      estado.orden = elementos.orden.value;
      pintarProductos();
    });
    elementos.modal.addEventListener("click", (e) => {
      if (e.target === elementos.modal || e.target.closest("[data-cerrar]")) elementos.modal.close();
    });

    Carrito.cargar();
    cargarCatalogo();
  }

  iniciar();
})();
