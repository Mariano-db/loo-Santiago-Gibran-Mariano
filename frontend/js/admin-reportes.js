/* Reportes: ventas, productos mas vendidos, inventario y clientes, con descarga en CSV. */
(() => {
  const { h, formatoDinero, aviso } = Ui;

  const TIPOS = [
    { id: "ventas", titulo: "Ventas", permiso: "VER_VENTAS", fechas: true, descripcion: "Pedidos del periodo con totales por método de pago." },
    { id: "productos", titulo: "Productos más vendidos", permiso: "VER_VENTAS", fechas: true, descripcion: "Unidades e ingresos por producto." },
    { id: "inventario", titulo: "Inventario", permiso: "GESTIONAR_PRODUCTOS", fechas: false, descripcion: "Existencias actuales y valor del inventario." },
    { id: "clientes", titulo: "Clientes", permiso: "GESTIONAR_USUARIOS", fechas: true, descripcion: "Compras por cliente registrado." },
  ];
  const COLUMNA_DINERO = /(subtotal|descuento|total|precio|valor|ingresos|gastado)/i;
  const RESUMEN_DINERO = /(ventas|descuentos|ticket|valor|ingresos|total vendido)/i;

  Admin.secciones.push({
    id: "reportes",
    titulo: "Reportes",
    permiso: null,
    visiblePara: (usuario) => TIPOS.some((t) => usuario.permisos.includes(t.permiso)),
    async render(contenedor, ctx) {
      const disponibles = TIPOS.filter((t) => ctx.usuario.permisos.includes(t.permiso));
      const zona = h("div", {});
      let ultimo = null;

      const tipo = h("select", { id: "rep-tipo", "aria-label": "Tipo de reporte" },
        disponibles.map((t) => h("option", { value: t.id }, t.titulo)));
      const desde = h("input", { type: "date", id: "rep-desde", "aria-label": "Desde" });
      const hasta = h("input", { type: "date", id: "rep-hasta", "aria-label": "Hasta" });
      const descripcion = h("p", { class: "resumen" });
      const botonGenerar = h("button", { type: "button", class: "boton boton--primario boton--chico boton--auto" }, "Generar reporte");
      const botonCsv = h("button", { type: "button", class: "boton boton--secundario boton--chico boton--auto", hidden: true }, "Descargar CSV");
      const botonImprimir = h("button", { type: "button", class: "boton boton--secundario boton--chico boton--auto", hidden: true,
        onclick: () => window.print() }, "Imprimir");

      function actual() { return TIPOS.find((t) => t.id === tipo.value); }

      function sincronizar() {
        const t = actual();
        desde.disabled = hasta.disabled = !t.fechas;
        descripcion.textContent = t.descripcion + (t.fechas ? " Deja las fechas vacías para ver todo el historial." : "");
      }

      function parametros(formato) {
        const partes = [];
        if (actual().fechas && desde.value) partes.push("desde=" + encodeURIComponent(desde.value));
        if (actual().fechas && hasta.value) partes.push("hasta=" + encodeURIComponent(hasta.value));
        if (formato) partes.push("formato=" + formato);
        return partes.length ? "?" + partes.join("&") : "";
      }

      function celda(valor, titulo) {
        if (typeof valor === "number") {
          return COLUMNA_DINERO.test(titulo) ? formatoDinero(valor) : String(valor);
        }
        return valor === null || valor === undefined ? "" : String(valor);
      }

      function pintar(reporte) {
        Ui.vaciar(zona);
        const resumen = Object.entries(reporte.resumen);
        zona.append(
          h("div", { class: "reporte__encabezado" }, h("h2", {}, reporte.titulo), h("p", { class: "resumen" }, reporte.periodo)),
          resumen.length ? h("div", { class: "tarjetas" }, resumen.map(([clave, valor]) => h("div", { class: "dato" },
            h("p", { class: "dato__titulo" }, clave),
            h("p", { class: "dato__valor" }, typeof valor === "number"
              ? (RESUMEN_DINERO.test(clave) ? formatoDinero(valor) : String(Math.round(valor * 100) / 100)) : String(valor))))) : null,
          Admin.tabla(
            reporte.columnas.map((titulo, i) => ({
              titulo,
              clase: reporte.filas.length && typeof reporte.filas[0][i] === "number" && COLUMNA_DINERO.test(titulo) ? "num" : "",
              celda: (fila) => celda(fila[i], titulo),
            })),
            reporte.filas, { vacio: "No hay datos para este periodo." }));
      }

      async function generar() {
        botonGenerar.disabled = true;
        Ui.vaciar(zona);
        zona.append(Ui.esqueletoCabecera(), Ui.esqueletoTabla(5, 6));
        try {
          ultimo = await Api.get("/api/admin/reportes/" + tipo.value + parametros(null));
          pintar(ultimo);
          botonCsv.hidden = false;
          botonImprimir.hidden = false;
        } catch (error) {
          Ui.vaciar(zona);
          zona.append(h("div", { class: "vacio vacio--rejilla" }, h("p", { class: "vacio__titulo" }, "No se pudo generar el reporte"), h("p", {}, error.message)));
          aviso(error.message, "error");
        } finally {
          botonGenerar.disabled = false;
        }
      }

      async function descargar() {
        botonCsv.disabled = true;
        try {
          const respuesta = await fetch("/api/admin/reportes/" + tipo.value + parametros("csv"), {
            headers: { Authorization: "Bearer " + Api.token() },
          });
          if (!respuesta.ok) {
            let mensaje = "No se pudo descargar el archivo";
            try { mensaje = (await respuesta.json()).error || mensaje; } catch (e) { /* sin cuerpo */ }
            throw new Error(mensaje);
          }
          const blob = await respuesta.blob();
          const enlace = h("a", { href: URL.createObjectURL(blob), download: "reporte-" + tipo.value + ".csv" });
          document.body.append(enlace);
          enlace.click();
          enlace.remove();
          setTimeout(() => URL.revokeObjectURL(enlace.href), 2000);
        } catch (error) {
          aviso(error.message, "error");
        } finally {
          botonCsv.disabled = false;
        }
      }

      botonGenerar.addEventListener("click", generar);
      botonCsv.addEventListener("click", descargar);
      tipo.addEventListener("change", () => { sincronizar(); botonCsv.hidden = true; botonImprimir.hidden = true; });

      contenedor.append(
        Admin.cabecera("Reportes", "Genera reportes y descárgalos en CSV (se abre en Excel) o imprímelos."),
        h("div", { class: "filtros filtros--reporte" },
          h("label", { class: "filtros__campo" }, "Reporte", tipo),
          h("label", { class: "filtros__campo" }, "Desde", desde),
          h("label", { class: "filtros__campo" }, "Hasta", hasta),
          botonGenerar, botonCsv, botonImprimir),
        descripcion,
        zona);
      sincronizar();
      await generar();
    },
  });
})();
