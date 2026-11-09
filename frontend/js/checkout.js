/* Pantalla de pago: metodo, validaciones, cobro y confirmacion del pedido. */
(() => {
  const { h, vaciar, formatoDinero } = Ui;
  const contenido = document.getElementById("contenido");

  const METODOS = [
    { id: "TARJETA", nombre: "Tarjeta", nota: "Débito o crédito", icono: "M3 6h18v12H3zM3 10h18" },
    { id: "TRANSFERENCIA", nombre: "Transferencia", nota: "Con tu referencia bancaria", icono: "M4 10h16M6 10v8M10 10v8M14 10v8M18 10v8M3 20h18M12 4l9 5H3z" },
    { id: "PAYPAL", nombre: "PayPal", nota: "Con tu correo de PayPal", icono: "M7 21l2-14h6a4 4 0 0 1 0 8h-4M5 21h4" },
    { id: "EFECTIVO", nombre: "Efectivo", nota: "Pagas al recoger", icono: "M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M7 12h.01M17 12h.01" },
  ];

  let carrito = null;
  let metodo = "TARJETA";
  let enviando = false;

  // ---------- Utilidades ----------

  function icono(trazo, clase) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    if (clase) svg.setAttribute("class", clase);
    const ruta = document.createElementNS("http://www.w3.org/2000/svg", "path");
    ruta.setAttribute("d", trazo);
    svg.append(ruta);
    return svg;
  }

  function luhn(numero) {
    let suma = 0;
    let doblar = false;
    for (let i = numero.length - 1; i >= 0; i--) {
      let digito = numero.charCodeAt(i) - 48;
      if (doblar) {
        digito *= 2;
        if (digito > 9) digito -= 9;
      }
      suma += digito;
      doblar = !doblar;
    }
    return suma % 10 === 0;
  }

  function campo(id, etiqueta, atributos, ayuda) {
    return h("div", { class: "campo" },
      h("label", { for: id }, etiqueta),
      h("input", Object.assign({ id, name: id }, atributos)),
      ayuda ? h("p", { class: "ayuda" }, ayuda) : null,
      h("p", { class: "campo__error", id: "error-" + id, hidden: true }));
  }

  function descripcionLinea(item) {
    return [item.color, item.talla].filter(Boolean).join(" · ");
  }

  // ---------- Resumen del pedido ----------

  function resumen() {
    return h("aside", { class: "caja resumen-pedido", "aria-label": "Resumen del pedido" },
      h("h2", {}, "Tu pedido"),
      h("ul", {}, carrito.items.map((item) =>
        h("li", {},
          h("div", {},
            h("p", { class: "linea__nombre" }, item.cantidad + " × " + item.nombre),
            descripcionLinea(item) ? h("p", { class: "linea__detalle" }, descripcionLinea(item)) : null),
          h("strong", {}, formatoDinero(item.subtotal))))),
      h("dl", { class: "totales" },
        h("div", {}, h("dt", {}, "Subtotal"), h("dd", {}, formatoDinero(carrito.subtotal))),
        carrito.descuento > 0
          ? h("div", { class: "totales__descuento" },
              h("dt", {}, "Cupón " + (carrito.cupon ? carrito.cupon.codigo : "")), h("dd", {}, "−" + formatoDinero(carrito.descuento)))
          : null,
        h("div", { class: "totales__total" }, h("dt", {}, "Total"), h("dd", {}, formatoDinero(carrito.total)))),
      h("a", { class: "editar", href: "dashboard.html" }, "Editar carrito o cupón"));
  }

  // ---------- Formulario de pago ----------

  function selectorMetodos() {
    return h("fieldset", { class: "metodos" },
      h("legend", {}, "Método de pago"),
      h("div", { class: "metodos__lista" }, METODOS.map((m) =>
        h("label", { class: "metodo" },
          h("input", { type: "radio", name: "metodoPago", value: m.id, checked: m.id === metodo,
            onchange: () => { metodo = m.id; mostrarDatos(); Formularios.ocultarAviso(); } }),
          h("span", { class: "metodo__tarjeta" },
            icono(m.icono, "metodo__icono"),
            h("span", { class: "metodo__nombre" }, m.nombre, h("span", { class: "metodo__nota" }, m.nota)))))));
  }

  function datosTarjeta() {
    const numero = campo("numeroTarjeta", "Número de tarjeta",
      { type: "text", inputmode: "numeric", autocomplete: "cc-number", placeholder: "1234 5678 9012 3456", maxlength: "23" });
    numero.querySelector("input").addEventListener("input", (e) => {
      const digitos = e.target.value.replace(/\D/g, "").slice(0, 19);
      e.target.value = digitos.replace(/(.{4})/g, "$1 ").trim();
    });
    const vencimiento = campo("vencimiento", "Vencimiento",
      { type: "text", inputmode: "numeric", autocomplete: "cc-exp", placeholder: "MM/AA", maxlength: "5" });
    vencimiento.querySelector("input").addEventListener("input", (e) => {
      const digitos = e.target.value.replace(/\D/g, "").slice(0, 4);
      e.target.value = digitos.length > 2 ? digitos.slice(0, 2) + "/" + digitos.slice(2) : digitos;
    });
    const cvv = campo("cvv", "CVV",
      { type: "password", inputmode: "numeric", autocomplete: "cc-csc", placeholder: "123", maxlength: "4" });
    cvv.querySelector("input").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4); });

    return h("div", { class: "datos", id: "datos-TARJETA" }, numero, h("div", { class: "datos__fila" }, vencimiento, cvv));
  }

  function datosTransferencia() {
    return h("div", { class: "datos", id: "datos-TRANSFERENCIA", hidden: true },
      campo("referenciaBancaria", "Referencia bancaria",
        { type: "text", autocomplete: "off", placeholder: "Ej. REF123456", maxlength: "20" },
        "De 6 a 20 letras o números, tal como aparece en tu comprobante."));
  }

  function datosPaypal() {
    return h("div", { class: "datos", id: "datos-PAYPAL", hidden: true },
      campo("cuentaPaypal", "Correo de tu cuenta PayPal",
        { type: "email", autocomplete: "email", inputmode: "email", placeholder: "nombre@correo.com" }));
  }

  function datosEfectivo() {
    const idEscolar = campo("idEscolar", "ID escolar",
      { type: "text", inputmode: "numeric", autocomplete: "off", placeholder: "00xxxx", maxlength: "10" },
      "Lo pedimos para identificar los pagos en efectivo al recoger tu pedido. Empieza con 00.");
    idEscolar.querySelector("input").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10); });

    const bloque = campo("montoRecibido", "¿Con cuánto pagarás?",
      { type: "number", inputmode: "decimal", min: "0", step: "0.01", value: carrito.total.toFixed(2) },
      "Pagas en efectivo al recoger tu pedido. Escribe el monto con el que vas a pagar (debe cubrir el total).");
    const cambio = h("p", { class: "cambio", id: "cambio-estimado" });
    const actualizar = () => {
      const monto = parseFloat(bloque.querySelector("input").value);
      cambio.textContent = Number.isFinite(monto) && monto >= carrito.total
        ? "Cambio estimado: " + formatoDinero(monto - carrito.total) : "";
    };
    bloque.querySelector("input").addEventListener("input", actualizar);
    actualizar();
    return h("div", { class: "datos", id: "datos-EFECTIVO", hidden: true }, idEscolar, bloque, cambio);
  }

  function mostrarDatos() {
    METODOS.forEach((m) => {
      document.getElementById("datos-" + m.id).hidden = m.id !== metodo;
    });
    Formularios.limpiarErrores(["numeroTarjeta", "vencimiento", "cvv", "referenciaBancaria", "cuentaPaypal", "idEscolar", "montoRecibido"]);
  }

  /** Valida solo el metodo elegido. Devuelve el cuerpo para /api/checkout o null si hay errores. */
  function construirPago() {
    const valor = (id) => document.getElementById(id).value;
    const cuerpo = { metodoPago: metodo };
    let valido = true;
    const fallar = (id, mensaje) => { Formularios.errorCampo(id, mensaje); valido = false; };

    if (metodo === "TARJETA") {
      const numero = valor("numeroTarjeta").replace(/\s/g, "");
      if (!/^\d{13,19}$/.test(numero) || !luhn(numero)) fallar("numeroTarjeta", "El número de tarjeta no es válido.");

      const partes = valor("vencimiento").split("/");
      const mes = parseInt(partes[0], 10);
      const anio = partes[1] && partes[1].length === 2 ? 2000 + parseInt(partes[1], 10) : NaN;
      const hoy = new Date();
      if (!(mes >= 1 && mes <= 12) || Number.isNaN(anio)) {
        fallar("vencimiento", "Escribe el vencimiento como MM/AA.");
      } else if (anio < hoy.getFullYear() || (anio === hoy.getFullYear() && mes < hoy.getMonth() + 1)) {
        fallar("vencimiento", "La tarjeta está vencida.");
      }

      if (!/^\d{3,4}$/.test(valor("cvv"))) fallar("cvv", "El CVV debe tener 3 o 4 dígitos.");

      Object.assign(cuerpo, { numeroTarjeta: numero, mesVencimiento: mes, anioVencimiento: anio, cvv: valor("cvv") });
    } else if (metodo === "TRANSFERENCIA") {
      const referencia = valor("referenciaBancaria").trim();
      if (!/^[A-Za-z0-9]{6,20}$/.test(referencia)) fallar("referenciaBancaria", "Usa de 6 a 20 letras o números, sin espacios.");
      cuerpo.referenciaBancaria = referencia;
    } else if (metodo === "PAYPAL") {
      const cuenta = valor("cuentaPaypal").trim();
      if (!Formularios.correoValido(cuenta)) fallar("cuentaPaypal", "Escribe un correo válido.");
      cuerpo.cuentaPaypal = cuenta;
    } else if (metodo === "EFECTIVO") {
      const idEscolar = valor("idEscolar").trim();
      if (!/^00\d{4,8}$/.test(idEscolar)) fallar("idEscolar", "Escribe tu ID escolar: empieza con 00 y tiene de 6 a 10 dígitos (ej. 001234).");
      cuerpo.idEscolar = idEscolar;

      const monto = parseFloat(valor("montoRecibido"));
      if (!Number.isFinite(monto) || monto < carrito.total) {
        fallar("montoRecibido", "El monto debe ser al menos " + formatoDinero(carrito.total) + ".");
      }
      cuerpo.montoRecibido = monto;
    }
    return valido ? cuerpo : null;
  }

  async function pagar(evento) {
    evento.preventDefault();
    if (enviando) return;
    Formularios.ocultarAviso();
    Formularios.limpiarErrores(["numeroTarjeta", "vencimiento", "cvv", "referenciaBancaria", "cuentaPaypal", "idEscolar", "montoRecibido"]);

    const cuerpo = construirPago();
    if (!cuerpo) {
      const primero = document.querySelector('[aria-invalid="true"]');
      if (primero) primero.focus();
      return;
    }

    const boton = document.getElementById("pagar");
    enviando = true;
    Formularios.cargando(boton, true, "Procesando pago…");
    try {
      const pedido = await Api.post("/api/checkout", cuerpo);
      confirmacion(pedido);
    } catch (error) {
      Formularios.mostrarAviso(error.message);
      document.getElementById("aviso").scrollIntoView({ block: "center", behavior: "smooth" });
      Formularios.cargando(boton, false);
      enviando = false;
    }
  }

  function formularioPago() {
    return h("form", { class: "caja", id: "formulario-pago", novalidate: true, onsubmit: pagar },
      h("h2", {}, "Pago"),
      h("div", { id: "aviso", class: "aviso aviso--error", role: "alert", hidden: true }),
      selectorMetodos(),
      datosTarjeta(), datosTransferencia(), datosPaypal(), datosEfectivo(),
      h("div", { class: "pago__acciones" },
        h("button", { type: "submit", class: "boton boton--primario", id: "pagar" },
          h("span", { class: "boton__spinner", hidden: true }),
          h("span", { class: "boton__texto" }, "Pagar " + formatoDinero(carrito.total))),
        h("p", { class: "nota-seguridad" }, "No guardamos los datos de tu tarjeta.")));
  }

  // ---------- Confirmacion ----------

  function confirmacion(pedido) {
    const fecha = pedido.fecha
      ? new Date(pedido.fecha).toLocaleString("es-MX", { dateStyle: "long", timeStyle: "short" }) : "";
    const nombres = { TARJETA: "Tarjeta", TRANSFERENCIA: "Transferencia", PAYPAL: "PayPal", EFECTIVO: "Efectivo" };

    const filas = [
      ["Pedido", "#" + pedido.id],
      ["Fecha", fecha],
      ["Método de pago", nombres[pedido.metodoPago] || pedido.metodoPago],
      ["Estado", pedido.estado === "PAGADO" ? "Pagado" : pedido.estado],
    ];
    if (pedido.referenciaPago) filas.push(["Referencia", pedido.referenciaPago]);
    if (typeof pedido.cambio === "number" && pedido.cambio > 0) filas.push(["Tu cambio", formatoDinero(pedido.cambio)]);

    vaciar(contenido);
    document.title = "Pedido confirmado · A-Store Anáhuac Cancún";
    contenido.append(h("section", { class: "confirmacion" },
      h("div", { class: "confirmacion__marca" }, icono("M5 12.5l4.5 4.5L19 7.5")),
      h("h1", { tabindex: "-1", id: "titulo-confirmacion" }, "¡Gracias por tu compra!"),
      h("p", { class: "confirmacion__sub" }, "Tu pago fue aprobado y tu pedido quedó registrado."),
      h("div", { class: "caja" },
        h("dl", { class: "ficha" }, filas.map(([titulo, dato]) => h("div", {}, h("dt", {}, titulo), h("dd", {}, dato)))),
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
          h("div", { class: "totales__total" }, h("dt", {}, "Total pagado"), h("dd", {}, formatoDinero(pedido.total))))),
      h("div", { class: "confirmacion__acciones" },
        h("a", { class: "boton boton--secundario", href: "pedidos.html" }, "Ver mis pedidos"),
        h("a", { class: "boton boton--primario", href: "dashboard.html" }, "Seguir comprando"))));
    const titulo = document.getElementById("titulo-confirmacion");
    if (titulo) titulo.focus();
    window.scrollTo({ top: 0 });
  }

  // ---------- Estados auxiliares ----------

  function mensaje(titulo, texto, enlace, etiqueta) {
    vaciar(contenido);
    contenido.append(h("div", { class: "vacio vacio--rejilla" },
      h("p", { class: "vacio__titulo" }, titulo),
      h("p", {}, texto),
      h("a", { class: "boton boton--primario boton--chico", href: enlace, style: "width:auto" }, etiqueta)));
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

    if (usuario.rol === "INVITADO" || usuario.tipo === "INVITADO") {
      vaciar(contenido);
      contenido.append(h("div", { class: "vacio vacio--rejilla" },
        h("p", { class: "vacio__titulo" }, "Crea una cuenta para comprar"),
        h("p", {}, "Como invitado solo puedes ver y buscar productos. Para pagar necesitas una cuenta."),
        h("div", {},
          h("a", { class: "boton boton--primario boton--chico", href: "registro.html", style: "width:auto;margin:4px" }, "Crear cuenta"),
          h("a", { class: "boton boton--secundario boton--chico", href: "login.html", style: "width:auto;margin:4px" }, "Iniciar sesión"))));
      return;
    }

    if (usuario.rol !== "CLIENTE") {
      mensaje("Esta cuenta no puede comprar",
        "Las cuentas de " + usuario.rol.toLowerCase() + " no realizan compras. Entra con una cuenta de cliente o como invitado.",
        "dashboard.html", "Volver a la tienda");
      return;
    }

    try {
      carrito = await Api.get("/api/carrito");
    } catch (error) {
      mensaje("No se pudo cargar tu carrito", error.message, "dashboard.html", "Volver a la tienda");
      return;
    }

    if (carrito.items.length === 0) {
      mensaje("Tu carrito está vacío", "Agrega productos antes de pagar.", "dashboard.html", "Ir a la tienda");
      return;
    }

    vaciar(contenido);
    contenido.append(
      h("h1", {}, "Finalizar compra"),
      h("div", { class: "pago__rejilla" }, formularioPago(), resumen()));
    mostrarDatos();
  }

  iniciar();
})();
