/* Productos: listado, alta, edicion, activar/desactivar y eliminacion. */
(() => {
  const { h, formatoDinero, normalizar, aviso } = Ui;
  const POCAS_PIEZAS = 10;

  Admin.secciones.push({
    id: "productos",
    titulo: "Productos",
    permiso: "GESTIONAR_PRODUCTOS",
    async render(contenedor) {
      const estado = { productos: [], categorias: [], texto: "", categoria: "", estado: "" };
      const zonaTabla = h("div", {});

      async function cargar() {
        const [productos, categorias] = await Promise.all([Api.get("/api/admin/productos"), Api.get("/api/categorias")]);
        estado.productos = productos;
        estado.categorias = categorias;
        pintarTabla();
      }

      function filtrados() {
        const buscado = normalizar(estado.texto.trim());
        return estado.productos.filter((p) => {
          if (buscado && !normalizar([p.nombre, p.sku, p.descripcion].join(" ")).includes(buscado)) return false;
          if (estado.categoria && (!p.categoria || String(p.categoria.id) !== estado.categoria)) return false;
          if (estado.estado === "activos" && !p.activo) return false;
          if (estado.estado === "inactivos" && p.activo) return false;
          if (estado.estado === "agotados" && p.stock > 0) return false;
          if (estado.estado === "poco" && !(p.stock > 0 && p.stock <= POCAS_PIEZAS)) return false;
          return true;
        });
      }

      function celdaStock(p) {
        const tono = p.stock === 0 ? "mal" : p.stock <= POCAS_PIEZAS ? "alerta" : "ok";
        return h("span", { class: "insignia-estado insignia-estado--" + tono }, p.stock === 0 ? "Agotado" : p.stock + " pzas");
      }

      function pintarTabla() {
        const filas = filtrados();
        Ui.vaciar(zonaTabla);
        zonaTabla.append(Admin.tabla([
          { titulo: "Producto", celda: (p) => h("div", { class: "celda-producto" },
              h("div", { class: "miniatura" }, p.imagen ? h("img", { src: p.imagen, alt: "", loading: "lazy",
                onerror: (e) => e.target.remove() }) : null),
              h("div", {}, h("span", { class: "tabla__principal" }, p.nombre),
                h("span", { class: "tabla__secundario" }, p.sku + (p.variantes.length ? " · " + p.variantes.length + " variantes" : "")))) },
          { titulo: "Categoría", celda: (p) => p.categoria ? p.categoria.nombre : "—" },
          { titulo: "Precio", clase: "num", celda: (p) => formatoDinero(p.precio) },
          { titulo: "Stock", celda: celdaStock },
          { titulo: "Activo", celda: (p) => h("label", { class: "interruptor", title: p.activo ? "Visible en la tienda" : "Oculto en la tienda" },
              h("input", { type: "checkbox", checked: p.activo, "aria-label": "Activo: " + p.nombre,
                onchange: (e) => alternarActivo(p, e.target) }),
              h("span", {})) },
          { titulo: "", clase: "acciones", celda: (p) => h("div", {},
              h("button", { type: "button", class: "boton-chico", onclick: () => abrirFormulario(p) }, "Editar"), " ",
              h("button", { type: "button", class: "boton-chico boton-chico--peligro", onclick: () => eliminar(p) }, "Eliminar")) },
        ], filas, {
          vacio: estado.productos.length ? "Ningún producto coincide con los filtros." : "Aún no hay productos. Crea el primero con “Nuevo producto”.",
          claseFila: (p) => (p.activo ? "" : "inactivo"),
        }));
      }

      async function alternarActivo(producto, casilla) {
        casilla.disabled = true;
        try {
          const actualizado = await Api.put("/api/admin/productos/" + producto.id, { activo: casilla.checked });
          Object.assign(producto, actualizado);
          aviso(producto.nombre + (actualizado.activo ? " ahora es visible" : " ahora está oculto"));
          pintarTabla();
        } catch (error) {
          casilla.checked = !casilla.checked;
          casilla.disabled = false;
          aviso(error.message, "error");
        }
      }

      async function eliminar(producto) {
        const si = await Admin.confirmar({
          titulo: "Eliminar producto",
          mensaje: "Se eliminará “" + producto.nombre + "” del catálogo. Los pedidos ya hechos conservan su detalle. Esta acción no se puede deshacer.",
          aceptar: "Eliminar", peligro: true,
        });
        if (!si) return;
        try {
          await Api.del("/api/admin/productos/" + producto.id);
          estado.productos = estado.productos.filter((p) => p.id !== producto.id);
          aviso("Producto eliminado");
          pintarTabla();
        } catch (error) {
          aviso(error.message, "error");
        }
      }

      // ---------- Formulario ----------

      function filaVariante(v) {
        const fila = h("div", { class: "variante-fila" },
          h("input", { type: "text", placeholder: "SKU", "aria-label": "SKU de la variante", value: v.sku || "", "data-campo": "sku" }),
          h("input", { type: "text", placeholder: "Color", "aria-label": "Color", value: v.color || "", "data-campo": "color" }),
          h("input", { type: "text", placeholder: "Talla", "aria-label": "Talla", value: v.talla || "", "data-campo": "talla" }),
          h("input", { type: "number", min: "0", step: "0.01", placeholder: "Precio", "aria-label": "Precio de la variante (opcional)",
            value: v.precioVenta !== undefined && v.precioVenta !== null ? String(v.precioVenta) : "", "data-campo": "precioVenta" }),
          h("button", { type: "button", class: "boton-chico boton-chico--peligro", "aria-label": "Quitar variante",
            onclick: () => fila.remove() }, Ui.icono("cerrar", 16)));
        if (v.id !== undefined && v.id !== null) fila.dataset.id = String(v.id);
        return fila;
      }

      function abrirFormulario(producto) {
        const edicion = !!producto;
        const p = producto || { activo: true, variantes: [] };
        const listaVariantes = h("div", {});
        (p.variantes || []).forEach((v) => listaVariantes.append(filaVariante(v)));

        const selectorCategoria = h("select", { id: "categoriaId", name: "categoriaId" },
          h("option", { value: "" }, "Elige una categoría"),
          estado.categorias.map((c) => h("option", { value: String(c.id), selected: p.categoria && p.categoria.id === c.id }, c.nombre)));

        const formulario = h("form", { class: "formulario-admin", novalidate: true },
          h("h2", {}, edicion ? "Editar producto" : "Nuevo producto"),
          h("div", { class: "aviso aviso--error", role: "alert", hidden: true }),
          Admin.campo("nombre", "Nombre", { type: "text", value: p.nombre || "", required: true }),
          h("div", { class: "datos__fila" },
            Admin.campo("sku", "SKU", { type: "text", value: p.sku || "", required: true, placeholder: "ASTR-XXX-001" }),
            h("div", { class: "campo" }, h("label", { for: "categoriaId" }, "Categoría"), selectorCategoria,
              h("p", { class: "campo__error", id: "error-categoriaId", hidden: true }))),
          h("div", { class: "datos__fila" },
            Admin.campo("precio", "Precio (MXN)", { type: "number", min: "0", step: "0.01", value: p.precio !== undefined ? String(p.precio) : "", required: true }),
            Admin.campo("stock", "Stock", { type: "number", min: "0", step: "1", value: p.stock !== undefined ? String(p.stock) : "", required: true })),
          h("div", { class: "campo" }, h("label", { for: "descripcion" }, "Descripción"),
            h("textarea", { id: "descripcion", name: "descripcion" }, p.descripcion || "")),
          h("div", { class: "datos__fila" },
            Admin.campo("capacidad", "Capacidad (opcional)", { type: "text", value: p.capacidad || "", placeholder: "750 ml" }),
            Admin.campo("marca", "Marca", { type: "text", value: p.marca || "Anahuac" })),
          Admin.campo("imagen", "Imagen (ruta)", { type: "text", value: p.imagen || "", placeholder: "img/productos/pluma.jpg" },
            "Copia la foto a frontend/img/productos/ y escribe aquí su ruta. Déjalo vacío para no mostrar foto."),
          h("div", { class: "variantes" },
            h("h3", {}, "Variantes (color y talla)"),
            h("p", { class: "variantes__ayuda" }, "Opcional. Si agregas variantes, el cliente elige color y talla. El stock se comparte entre todas."),
            listaVariantes,
            h("button", { type: "button", class: "boton-chico", onclick: () => listaVariantes.append(filaVariante({})) }, "+ Agregar variante")),
          h("label", { class: "casilla" },
            h("input", { type: "checkbox", id: "activo", checked: p.activo !== false }), "Visible en la tienda"),
          h("div", { class: "formulario-admin__acciones" },
            h("button", { type: "button", class: "boton boton--secundario", onclick: () => caja.cerrar() }, "Cancelar"),
            h("button", { type: "submit", class: "boton boton--primario", id: "guardar-producto" }, edicion ? "Guardar cambios" : "Crear producto")));

        const caja = Admin.dialogo(formulario);

        formulario.addEventListener("submit", async (e) => {
          e.preventDefault();
          Admin.limpiarErrores(formulario);
          const valor = (id) => document.getElementById(id).value.trim();
          let valido = true;
          const fallar = (id, msg) => { Admin.errorCampo(id, msg); valido = false; };

          if (!valor("nombre")) fallar("nombre", "El nombre es obligatorio.");
          if (!valor("sku")) fallar("sku", "El SKU es obligatorio.");
          if (!valor("categoriaId")) fallar("categoriaId", "Elige una categoría.");
          const precio = parseFloat(valor("precio"));
          if (!Number.isFinite(precio) || precio < 0) fallar("precio", "Escribe un precio válido (0 o más).");
          const stock = Number(valor("stock"));
          if (valor("stock") === "" || !Number.isInteger(stock) || stock < 0) fallar("stock", "El stock debe ser un entero de 0 o más.");

          const variantes = [];
          listaVariantes.querySelectorAll(".variante-fila").forEach((fila) => {
            const leer = (campo) => fila.querySelector('[data-campo="' + campo + '"]').value.trim();
            const sku = leer("sku");
            const color = leer("color");
            const talla = leer("talla");
            const precioTexto = leer("precioVenta");
            if (!sku && !color && !talla && !precioTexto) return;
            if (!sku) {
              valido = false;
              Admin.avisoFormulario(formulario, "Cada variante necesita un SKU.");
              return;
            }
            const variante = { sku, color, talla };
            if (precioTexto !== "") variante.precioVenta = parseFloat(precioTexto);
            if (fila.dataset.id) variante.id = Number(fila.dataset.id);
            variantes.push(variante);
          });
          if (!valido) return;

          const cuerpo = {
            nombre: valor("nombre"), sku: valor("sku"), categoriaId: Number(valor("categoriaId")),
            precio, stock, descripcion: valor("descripcion"), capacidad: valor("capacidad"),
            marca: valor("marca"), imagen: valor("imagen"), activo: document.getElementById("activo").checked,
            variantes,
          };

          const boton = document.getElementById("guardar-producto");
          try {
            await Admin.conBoton(boton, "Guardando…", () => edicion
              ? Api.put("/api/admin/productos/" + p.id, cuerpo)
              : Api.post("/api/admin/productos", cuerpo));
            caja.cerrar();
            aviso(edicion ? "Cambios guardados" : "Producto creado");
            await cargar();
          } catch (error) {
            Admin.avisoFormulario(formulario, error.message);
          }
        });
        document.getElementById("nombre").focus();
      }

      // ---------- Estructura ----------

      const buscador = h("input", { type: "search", placeholder: "Buscar por nombre o SKU", "aria-label": "Buscar productos",
        oninput: (e) => { estado.texto = e.target.value; pintarTabla(); } });
      const filtroEstado = h("select", { "aria-label": "Filtrar por estado", onchange: (e) => { estado.estado = e.target.value; pintarTabla(); } },
        h("option", { value: "" }, "Todos"), h("option", { value: "activos" }, "Activos"), h("option", { value: "inactivos" }, "Desactivados"),
        h("option", { value: "poco" }, "Poco stock"), h("option", { value: "agotados" }, "Agotados"));
      const filtroCategoria = h("select", { "aria-label": "Filtrar por categoría", onchange: (e) => { estado.categoria = e.target.value; pintarTabla(); } });

      contenedor.append(
        Admin.cabecera("Productos", "Administra el catálogo, los precios y las existencias.",
          h("button", { type: "button", class: "boton boton--primario boton--auto boton--chico", onclick: () => abrirFormulario(null) }, "+ Nuevo producto")),
        h("div", { class: "filtros" }, buscador, filtroCategoria, filtroEstado),
        zonaTabla);

      await cargar();
      filtroCategoria.append(h("option", { value: "" }, "Todas las categorías"));
      estado.categorias.forEach((c) => filtroCategoria.append(h("option", { value: String(c.id) }, c.nombre)));
    },
  });
})();
