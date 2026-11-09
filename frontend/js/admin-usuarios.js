/* Usuarios: alta de cuentas, activar o desactivar, renombrar y restablecer contraseña. */
(() => {
  const { h, aviso } = Ui;
  const ROLES = { CLIENTE: "Cliente", ADMINISTRADOR: "Administrador", VENDEDOR: "Vendedor" };

  Admin.secciones.push({
    id: "usuarios",
    titulo: "Usuarios",
    permiso: "GESTIONAR_USUARIOS",
    async render(contenedor, ctx) {
      let usuarios = await Api.get("/api/admin/usuarios");
      const miId = ctx.usuario.id;
      const zona = h("div", {});

      async function recargar() {
        usuarios = await Api.get("/api/admin/usuarios");
        pintar();
      }

      function pintar() {
        Ui.vaciar(zona);
        zona.append(Admin.tabla([
          { titulo: "Nombre", celda: (u) => h("span", { class: "tabla__principal" }, u.nombre + (u.id === miId ? " (tú)" : "")) },
          { titulo: "Correo", celda: (u) => u.email },
          { titulo: "Rol", celda: (u) => ROLES[u.rol] || u.rol },
          { titulo: "Activa", celda: (u) => h("label", { class: "interruptor",
              title: u.id === miId ? "No puedes desactivar tu propia cuenta" : (u.activo ? "Desactivar cuenta" : "Activar cuenta") },
              h("input", { type: "checkbox", checked: u.activo, disabled: u.id === miId, "aria-label": "Cuenta activa: " + u.nombre,
                onchange: (e) => alternar(u, e.target) }),
              h("span", {})) },
          { titulo: "", clase: "acciones", celda: (u) => h("button", { type: "button", class: "boton-chico", onclick: () => editar(u) }, "Editar") },
        ], usuarios, { vacio: "No hay usuarios.", claseFila: (u) => (u.activo ? "" : "inactivo") }));
      }

      async function alternar(usuario, casilla) {
        const activar = casilla.checked;
        if (!activar) {
          const si = await Admin.confirmar({
            titulo: "Desactivar cuenta",
            mensaje: usuario.nombre + " ya no podrá iniciar sesión y se cerrarán sus sesiones abiertas. Podrás activarla de nuevo cuando quieras.",
            aceptar: "Desactivar", peligro: true,
          });
          if (!si) { casilla.checked = true; return; }
        }
        casilla.disabled = true;
        try {
          await Api.put("/api/admin/usuarios/" + usuario.id, { activo: activar });
          aviso("Cuenta de " + usuario.nombre + (activar ? " activada" : " desactivada"));
          await recargar();
        } catch (error) {
          casilla.checked = !activar;
          casilla.disabled = false;
          aviso(error.message, "error");
        }
      }

      function nueva() {
        const selector = h("select", { id: "rol", name: "rol" },
          h("option", { value: "CLIENTE" }, "Cliente (compra en la tienda)"),
          h("option", { value: "VENDEDOR" }, "Vendedor (ve y gestiona pedidos y devoluciones)"),
          h("option", { value: "ADMINISTRADOR" }, "Administrador (acceso completo)"));
        const formulario = h("form", { class: "formulario-admin", novalidate: true },
          h("h2", {}, "Nueva cuenta"),
          h("div", { class: "aviso aviso--error", role: "alert", hidden: true }),
          Admin.campo("nombre", "Nombre completo", { type: "text", autocomplete: "off" }),
          Admin.campo("email", "Correo electrónico", { type: "email", autocomplete: "off" }),
          Admin.campo("password", "Contraseña inicial", { type: "text", autocomplete: "new-password" },
            "Mínimo 8 caracteres, con letras y números. Compártela con la persona de forma segura."),
          h("div", { class: "campo" }, h("label", { for: "rol" }, "Rol"), selector),
          h("div", { class: "formulario-admin__acciones" },
            h("button", { type: "button", class: "boton boton--secundario", onclick: () => caja.cerrar() }, "Cancelar"),
            h("button", { type: "submit", class: "boton boton--primario", id: "guardar-usuario" }, "Crear cuenta")));
        const caja = Ui.dialogo(formulario);

        formulario.addEventListener("submit", async (e) => {
          e.preventDefault();
          Admin.limpiarErrores(formulario);
          const valor = (id) => document.getElementById(id).value;
          let valido = true;
          if (!valor("nombre").trim()) { Admin.errorCampo("nombre", "El nombre es obligatorio."); valido = false; }
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(valor("email").trim())) { Admin.errorCampo("email", "Escribe un correo válido."); valido = false; }
          const clave = valor("password");
          if (clave.length < 8 || !/[A-Za-z]/.test(clave) || !/\d/.test(clave)) {
            Admin.errorCampo("password", "Mínimo 8 caracteres, con letras y números."); valido = false;
          }
          if (!valido) return;
          try {
            await Admin.conBoton(document.getElementById("guardar-usuario"), "Creando…", () =>
              Api.post("/api/admin/usuarios", { rol: valor("rol"), nombre: valor("nombre").trim(), email: valor("email").trim(), password: clave }));
            caja.cerrar();
            aviso("Cuenta creada");
            await recargar();
          } catch (error) {
            Admin.avisoFormulario(formulario, error.message);
          }
        });
        document.getElementById("nombre").focus();
      }

      function editar(usuario) {
        const formulario = h("form", { class: "formulario-admin", novalidate: true },
          h("h2", {}, "Editar cuenta"),
          h("p", { class: "ayuda" }, usuario.email + " · " + (ROLES[usuario.rol] || usuario.rol)),
          h("div", { class: "aviso aviso--error", role: "alert", hidden: true }),
          Admin.campo("nombre", "Nombre", { type: "text", value: usuario.nombre }),
          Admin.campo("password", "Nueva contraseña (opcional)", { type: "text", autocomplete: "new-password" },
            "Déjala vacía para no cambiarla. Si la cambias, se cierran las sesiones de esta cuenta."),
          h("div", { class: "formulario-admin__acciones" },
            h("button", { type: "button", class: "boton boton--secundario", onclick: () => caja.cerrar() }, "Cancelar"),
            h("button", { type: "submit", class: "boton boton--primario", id: "guardar-usuario" }, "Guardar cambios")));
        const caja = Ui.dialogo(formulario);

        formulario.addEventListener("submit", async (e) => {
          e.preventDefault();
          Admin.limpiarErrores(formulario);
          const nombre = document.getElementById("nombre").value.trim();
          const clave = document.getElementById("password").value;
          let valido = true;
          if (!nombre) { Admin.errorCampo("nombre", "El nombre es obligatorio."); valido = false; }
          if (clave && (clave.length < 8 || !/[A-Za-z]/.test(clave) || !/\d/.test(clave))) {
            Admin.errorCampo("password", "Mínimo 8 caracteres, con letras y números."); valido = false;
          }
          if (!valido) return;
          const cuerpo = {};
          if (nombre !== usuario.nombre) cuerpo.nombre = nombre;
          if (clave) cuerpo.password = clave;
          if (Object.keys(cuerpo).length === 0) { caja.cerrar(); return; }
          try {
            await Admin.conBoton(document.getElementById("guardar-usuario"), "Guardando…", () =>
              Api.put("/api/admin/usuarios/" + usuario.id, cuerpo));
            caja.cerrar();
            aviso("Cuenta actualizada");
            await recargar();
          } catch (error) {
            Admin.avisoFormulario(formulario, error.message);
          }
        });
      }

      contenedor.append(
        Admin.cabecera("Usuarios", "Crea cuentas de vendedor o administrador y controla quién puede entrar.",
          h("button", { type: "button", class: "boton boton--primario boton--auto boton--chico", onclick: nueva }, "+ Nueva cuenta")),
        zona);
      pintar();
    },
  });
})();
