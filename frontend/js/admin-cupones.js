/* Cupones: alta, edicion, activar/desactivar y eliminacion. */
(() => {
  const { h, aviso } = Ui;

  function vigencia(c) {
    if (!c.activo) return h("span", { class: "insignia-estado insignia-estado--neutro" }, "Desactivado");
    if (c.vigente) return h("span", { class: "insignia-estado insignia-estado--ok" }, "Vigente");
    return h("span", { class: "insignia-estado insignia-estado--alerta" }, "Fuera de fechas");
  }

  Admin.secciones.push({
    id: "cupones",
    titulo: "Cupones",
    permiso: "GESTIONAR_CUPONES",
    async render(contenedor) {
      let cupones = [];
      const zonaTabla = h("div", {});

      async function cargar() {
        cupones = await Api.get("/api/admin/cupones");
        pintar();
      }

      function pintar() {
        Ui.vaciar(zonaTabla);
        zonaTabla.append(Admin.tabla([
          { titulo: "Código", celda: (c) => h("span", { class: "tabla__principal" }, c.codigo) },
          { titulo: "Descuento", celda: (c) => c.tipoDescuento === "PORCENTAJE" ? c.valor + " %" : Ui.formatoDinero(c.valor) },
          { titulo: "Vigencia", celda: (c) => (c.fechaInicio || "—") + "  →  " + (c.fechaFin || "—") },
          { titulo: "Estado", celda: vigencia },
          { titulo: "Activo", celda: (c) => h("label", { class: "interruptor" },
              h("input", { type: "checkbox", checked: c.activo, "aria-label": "Activo: " + c.codigo,
                onchange: (e) => alternar(c, e.target) }),
              h("span", {})) },
          { titulo: "", clase: "acciones", celda: (c) => h("div", {},
              h("button", { type: "button", class: "boton-chico", onclick: () => abrirFormulario(c) }, "Editar"), " ",
              h("button", { type: "button", class: "boton-chico boton-chico--peligro", onclick: () => eliminar(c) }, "Eliminar")) },
        ], cupones, { vacio: "Aún no hay cupones. Crea el primero con “Nuevo cupón”." }));
      }

      async function alternar(cupon, casilla) {
        casilla.disabled = true;
        try {
          Object.assign(cupon, await Api.put("/api/admin/cupones/" + cupon.id, { activo: casilla.checked }));
          aviso("Cupón " + cupon.codigo + (cupon.activo ? " activado" : " desactivado"));
          pintar();
        } catch (error) {
          casilla.checked = !casilla.checked;
          casilla.disabled = false;
          aviso(error.message, "error");
        }
      }

      async function eliminar(cupon) {
        const si = await Admin.confirmar({
          titulo: "Eliminar cupón",
          mensaje: "Se eliminará el cupón " + cupon.codigo + ". Los pedidos que ya lo usaron conservan su descuento.",
          aceptar: "Eliminar", peligro: true,
        });
        if (!si) return;
        try {
          await Api.del("/api/admin/cupones/" + cupon.id);
          cupones = cupones.filter((c) => c.id !== cupon.id);
          aviso("Cupón eliminado");
          pintar();
        } catch (error) {
          aviso(error.message, "error");
        }
      }

      function abrirFormulario(cupon) {
        const edicion = !!cupon;
        const c = cupon || { tipoDescuento: "PORCENTAJE", activo: true };
        // Fecha local (no UTC), para que un cupon nuevo ya sea vigente hoy.
        const ahora = new Date();
        const hoy = ahora.getFullYear() + "-" + String(ahora.getMonth() + 1).padStart(2, "0") + "-" + String(ahora.getDate()).padStart(2, "0");

        const selectorTipo = h("select", { id: "tipoDescuento", name: "tipoDescuento" },
          h("option", { value: "PORCENTAJE", selected: c.tipoDescuento === "PORCENTAJE" }, "Porcentaje (%)"),
          h("option", { value: "MONTO_FIJO", selected: c.tipoDescuento === "MONTO_FIJO" }, "Monto fijo (MXN)"));

        const formulario = h("form", { class: "formulario-admin", novalidate: true },
          h("h2", {}, edicion ? "Editar cupón" : "Nuevo cupón"),
          h("div", { class: "aviso aviso--error", role: "alert", hidden: true }),
          Admin.campo("codigo", "Código", { type: "text", value: c.codigo || "", placeholder: "ANAHUAC10", autocomplete: "off", style: "text-transform:uppercase" }),
          h("div", { class: "datos__fila" },
            h("div", { class: "campo" }, h("label", { for: "tipoDescuento" }, "Tipo"), selectorTipo),
            Admin.campo("valor", "Valor", { type: "number", min: "0", step: "0.01", value: c.valor !== undefined ? String(c.valor) : "" })),
          h("div", { class: "datos__fila" },
            Admin.campo("fechaInicio", "Válido desde", { type: "date", value: c.fechaInicio || hoy }),
            Admin.campo("fechaFin", "Válido hasta", { type: "date", value: c.fechaFin || "" })),
          h("label", { class: "casilla" }, h("input", { type: "checkbox", id: "activo", checked: c.activo !== false }), "Activo"),
          h("div", { class: "formulario-admin__acciones" },
            h("button", { type: "button", class: "boton boton--secundario", onclick: () => caja.cerrar() }, "Cancelar"),
            h("button", { type: "submit", class: "boton boton--primario", id: "guardar-cupon" }, edicion ? "Guardar cambios" : "Crear cupón")));

        const caja = Admin.dialogo(formulario);

        formulario.addEventListener("submit", async (e) => {
          e.preventDefault();
          Admin.limpiarErrores(formulario);
          const valor = (id) => document.getElementById(id).value.trim();
          let valido = true;
          const fallar = (id, msg) => { Admin.errorCampo(id, msg); valido = false; };

          const codigo = valor("codigo").toUpperCase();
          if (!codigo) fallar("codigo", "El código es obligatorio.");
          const tipo = valor("tipoDescuento");
          const monto = parseFloat(valor("valor"));
          if (!Number.isFinite(monto) || monto <= 0) fallar("valor", "Escribe un valor mayor a 0.");
          else if (tipo === "PORCENTAJE" && monto > 100) fallar("valor", "El porcentaje no puede pasar de 100.");
          if (!valor("fechaInicio")) fallar("fechaInicio", "Elige la fecha de inicio.");
          if (!valor("fechaFin")) fallar("fechaFin", "Elige la fecha de fin.");
          else if (valor("fechaInicio") && valor("fechaFin") < valor("fechaInicio")) fallar("fechaFin", "No puede ser antes del inicio.");
          if (!valido) return;

          const cuerpo = {
            codigo, tipoDescuento: tipo, valor: monto, fechaInicio: valor("fechaInicio"),
            fechaFin: valor("fechaFin"), activo: document.getElementById("activo").checked,
          };
          const boton = document.getElementById("guardar-cupon");
          try {
            await Admin.conBoton(boton, "Guardando…", () => edicion
              ? Api.put("/api/admin/cupones/" + c.id, cuerpo)
              : Api.post("/api/admin/cupones", cuerpo));
            caja.cerrar();
            aviso(edicion ? "Cambios guardados" : "Cupón creado");
            await cargar();
          } catch (error) {
            Admin.avisoFormulario(formulario, error.message);
          }
        });
        document.getElementById("codigo").focus();
      }

      contenedor.append(
        Admin.cabecera("Cupones", "Descuentos que los clientes aplican desde su carrito.",
          h("button", { type: "button", class: "boton boton--primario boton--auto boton--chico", onclick: () => abrirFormulario(null) }, "+ Nuevo cupón")),
        zonaTabla);

      await cargar();
    },
  });
})();
