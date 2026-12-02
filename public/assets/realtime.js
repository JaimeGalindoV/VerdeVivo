(function (root, factory) {
  const realtime = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = realtime;
  }
  if (root) {
    root.VerdeVivoRealtime = realtime;
  }
})(typeof window === "undefined" ? globalThis : window, function () {
  function crearAviso(elemento, botonCerrar, duracion = 8000) {
    let temporizador;

    function ocultar() {
      clearTimeout(temporizador);
      elemento.hidden = true;
    }

    botonCerrar.addEventListener("click", ocultar);

    return {
      mostrar() {
        elemento.hidden = false;
        clearTimeout(temporizador);
        temporizador = setTimeout(ocultar, duracion);
      },
      ocultar,
    };
  }

  function escucharReportes(socket, { creado, actualizado }) {
    socket.on("reporte:creado", creado);
    socket.on("reporte:actualizado", actualizado);
  }

  function escucharPanelAdmin(socket, mostrarAviso, recargarReportes) {
    socket.on("reporte:creado", async () => {
      mostrarAviso();
      await recargarReportes();
    });
  }

  return { crearAviso, escucharReportes, escucharPanelAdmin };
});
