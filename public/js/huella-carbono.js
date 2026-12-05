(function () {
  const form = document.getElementById("carbon-form");
  const claveToken = "verde-vivo-token";
  const inputPeriodo = document.getElementById("record-period");
  const botonGuardar = document.getElementById("save-footprint");
  const botonActualizar = document.getElementById("refresh-history");
  const mensajeLogin = document.getElementById("login-required");
  const estadoGuardado = document.getElementById("save-status");
  const estadoHistorial = document.getElementById("history-status");
  const panelHistorial = document.getElementById("history-panel");
  const filasHistorial = document.getElementById("history-rows");
  const comparacionReciente = document.getElementById("latest-comparison");
  const resumenComparacion = document.getElementById("latest-comparison-summary");
  const listaConsejos = document.getElementById("comparison-advice");
  const camposNumericos = [
    "carKm",
    "planeHours",
    "busKm",
    "trainKm",
    "ledBulbs",
    "efficientBulbs",
    "incandescentBulbs",
    "acHours",
    "gamingDevices",
    "phones",
    "televisions",
    "tablets",
    "computerHours",
    "potato",
    "milk",
    "fish",
    "chicken",
    "pork",
    "beef",
  ];
  const camposBooleanos = [
    "refrigerator",
    "dishwasher",
    "microwave",
    "washer",
    "oven",
    "vacuum",
  ];
  const categorias = {
    avion: "plane",
    autobus: "bus",
    auto: "car",
    tren: "train",
    alimentacion: "food",
    electrodomesticos: "appliance",
    luz: "light",
  };
  let temporizador;
  let controlador;
  let solicitudActual = 0;
  let token = null;
  let tokenHistorialSolicitado = null;

  function leerFormulario() {
    const datos = {
      vehicleType: document.getElementById("vehicle-type").value,
      fuelType: document.getElementById("fuel-type").value,
    };

    camposNumericos.forEach((campo) => {
      const elemento = document.querySelector(`[name="${campo}"]`) ||
        document.getElementById(
          {
            ledBulbs: "led-bulbs",
            efficientBulbs: "efficient-bulbs",
            incandescentBulbs: "incandescent-bulbs",
            acHours: "ac-hours",
            gamingDevices: "gaming-devices",
            computerHours: "computer-hours",
          }[campo] || campo,
        );
      datos[campo] = Number(elemento.value);
    });

    camposBooleanos.forEach((campo) => {
      datos[campo] = document.getElementById(campo).checked;
    });

    return datos;
  }

  function formatoNumero(valor, decimales) {
    return new Intl.NumberFormat("es-MX", {
      maximumFractionDigits: decimales,
    }).format(valor);
  }

  function formatoMes(periodo) {
    return new Intl.DateTimeFormat("es-MX", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(periodo.anio, periodo.mes - 1, 15)));
  }

  function etiquetaTendencia(tendencia) {
    return {
      aumento: "Aumentó",
      disminucion: "Disminuyó",
      sin_cambio: "Sin cambio",
    }[tendencia] || "Sin comparación";
  }

  function textoCambio(comparacion) {
    const diferencia = comparacion.diferenciaKg;
    const signo = diferencia > 0 ? "+" : "";
    const porcentaje = comparacion.porcentajeCambio === null
      ? " (porcentaje no disponible: el registro anterior fue 0 kg)"
      : ` (${comparacion.porcentajeCambio > 0 ? "+" : ""}${formatoNumero(comparacion.porcentajeCambio, 2)} %)`;

    return `${signo}${formatoNumero(diferencia, 2)} kg respecto a ${formatoMes(comparacion.periodoAnterior)}${porcentaje}`;
  }

  async function solicitarApi(ruta, opciones = {}) {
    const encabezados = { Accept: "application/json" };
    if (token) encabezados.Authorization = `Bearer ${token}`;
    if (opciones.body !== undefined) {
      encabezados["Content-Type"] = "application/json";
    }

    const respuesta = await fetch(ruta, {
      ...opciones,
      headers: encabezados,
    });
    const tipoContenido = respuesta.headers.get("content-type") || "";

    if (!tipoContenido.includes("application/json")) {
      throw new Error("El servidor no devolvió una respuesta válida.");
    }

    const datos = await respuesta.json();
    if (!respuesta.ok) {
      const error = new Error(datos.error || "No se pudo completar la operación.");
      error.status = respuesta.status;
      throw error;
    }

    return datos;
  }

  function agregarCelda(fila, texto) {
    const celda = document.createElement("td");
    celda.textContent = texto;
    fila.append(celda);
    return celda;
  }

  function mostrarComparacionMasReciente(huellas) {
    const masReciente = huellas[0];
    const comparacion = masReciente && masReciente.comparacion;

    if (!comparacion) {
      comparacionReciente.hidden = true;
      listaConsejos.replaceChildren();
      return;
    }

    const tendencia = comparacion.tendencia;
    const diferencia = Math.abs(comparacion.diferenciaKg);
    const verbo = tendencia === "aumento"
      ? "aumentó"
      : tendencia === "disminucion"
        ? "disminuyó"
        : "se mantuvo sin cambio";
    const porcentaje = comparacion.porcentajeCambio === null
      ? "El porcentaje no está disponible porque el registro anterior fue 0 kg."
      : `El cambio fue de ${comparacion.porcentajeCambio > 0 ? "+" : ""}${formatoNumero(comparacion.porcentajeCambio, 2)} %.`;

    resumenComparacion.textContent =
      `En ${formatoMes(masReciente.periodo)}, tu huella ${verbo} ${formatoNumero(diferencia, 2)} kg respecto a ${formatoMes(comparacion.periodoAnterior)}. ${porcentaje}`;
    listaConsejos.replaceChildren();

    const consejos = Array.isArray(masReciente.consejos)
      ? masReciente.consejos
      : [];
    if (consejos.length === 0) {
      const consejo = document.createElement("li");
      consejo.textContent = tendencia === "disminucion"
        ? "¡Tu huella disminuyó respecto a tu registro anterior!"
        : "Tu huella se mantuvo igual que en tu registro anterior.";
      listaConsejos.append(consejo);
    } else {
      consejos.forEach(({ categoria, mensaje }) => {
        const consejo = document.createElement("li");
        consejo.textContent = `${categoria}: ${mensaje}`;
        listaConsejos.append(consejo);
      });
    }

    comparacionReciente.hidden = false;
  }

  function mostrarHistorial(huellas) {
    filasHistorial.replaceChildren();

    if (huellas.length === 0) {
      const fila = document.createElement("tr");
      const celda = document.createElement("td");
      celda.colSpan = 4;
      celda.textContent = "Aún no tienes huellas registradas.";
      fila.append(celda);
      filasHistorial.append(fila);
      comparacionReciente.hidden = true;
      estadoHistorial.textContent = "Guarda tu primer mes para iniciar la comparación.";
      return;
    }

    huellas.forEach((huella) => {
      const fila = document.createElement("tr");
      agregarCelda(fila, formatoMes(huella.periodo));
      agregarCelda(fila, `${formatoNumero(huella.totalKg, 2)} kg`);

      const comparacion = huella.comparacion;
      agregarCelda(
        fila,
        comparacion ? textoCambio(comparacion) : "Primer registro",
      );

      const celdaTendencia = agregarCelda(fila, "");
      const indicador = document.createElement("span");
      indicador.className = `trend-badge trend-${comparacion?.tendencia || "first"}`;
      indicador.textContent = comparacion
        ? etiquetaTendencia(comparacion.tendencia)
        : "Primer registro";
      celdaTendencia.append(indicador);
      filasHistorial.append(fila);
    });

    estadoHistorial.textContent = `${huellas.length} ${huellas.length === 1 ? "mes registrado" : "meses registrados"}.`;
    mostrarComparacionMasReciente(huellas);
  }

  function sincronizarSesion() {
    const tokenActual = sessionStorage.getItem(claveToken);
    if (tokenActual !== token) {
      token = tokenActual;
      tokenHistorialSolicitado = null;
    }

    const autenticado = Boolean(token);
    botonGuardar.disabled = !autenticado;
    botonActualizar.disabled = !autenticado;
    mensajeLogin.hidden = autenticado;
    panelHistorial.hidden = !autenticado;

    if (!autenticado) {
      filasHistorial.replaceChildren();
      comparacionReciente.hidden = true;
      estadoHistorial.textContent = "";
      return;
    }

    if (tokenHistorialSolicitado !== token) {
      tokenHistorialSolicitado = token;
      cargarHistorial(token);
    }
  }

  async function cargarHistorial(tokenSolicitado) {
    estadoHistorial.textContent = "Cargando historial…";

    try {
      const datos = await solicitarApi("/api/huellas");
      if (tokenSolicitado !== token) return;
      if (!Array.isArray(datos.huellas)) {
        throw new Error("El historial recibido no tiene un formato válido.");
      }

      mostrarHistorial(datos.huellas);
    } catch (error) {
      if (tokenSolicitado !== token) return;
      if (error.status === 401) {
        sessionStorage.removeItem(claveToken);
        token = null;
        tokenHistorialSolicitado = null;
        sincronizarSesion();
        estadoHistorial.textContent = "Tu sesión venció. Inicia sesión para consultar tus huellas.";
        return;
      }

      estadoHistorial.textContent =
        `No se pudo cargar el historial: ${error.message || "revisa tu conexión e inténtalo de nuevo."}`;
    }
  }

  async function guardarHuella() {
    const periodo = /^(\d{4})-(\d{2})$/.exec(inputPeriodo.value);
    if (!periodo) {
      estadoGuardado.textContent = "Selecciona un mes válido antes de guardar.";
      return;
    }

    const [anio, mes] = periodo.slice(1).map(Number);
    botonGuardar.disabled = true;
    estadoGuardado.textContent = "Guardando tu huella…";

    try {
      const datos = await solicitarApi("/api/huellas", {
        method: "POST",
        body: JSON.stringify({
          ...leerFormulario(),
          anio,
          mes,
        }),
      });
      const huella = datos.huella;
      estadoGuardado.textContent = huella.comparacion
        ? `Huella de ${formatoMes(huella.periodo)} guardada. Comparación: ${textoCambio(huella.comparacion)}.`
        : `Huella de ${formatoMes(huella.periodo)} guardada. Es tu primer registro.`;
      await cargarHistorial(token);
    } catch (error) {
      if (error.status === 401) {
        sessionStorage.removeItem(claveToken);
        token = null;
        tokenHistorialSolicitado = null;
        sincronizarSesion();
      }
      estadoGuardado.textContent =
        error.message || "No se pudo guardar la huella. Revisa tu conexión.";
    } finally {
      botonGuardar.disabled = !token;
    }
  }

  function mostrarError(mensaje) {
    const status = document.getElementById("result-status");
    const mensajeReferencia = document.getElementById("threshold-message");

    Object.values(categorias).forEach((id) => {
      document.getElementById(`${id}-total`).textContent = "--";
    });
    document.getElementById("total-grams").textContent = "--";
    document.getElementById("total-kg").innerHTML =
      "-- <span>kg CO₂</span>";
    document.getElementById("converted-kg").textContent = "--";
    document.getElementById("comparison-step").textContent = "No disponible";
    status.classList.remove("is-over");
    status.textContent = "No se pudo calcular";
    mensajeReferencia.classList.remove("is-over");
    mensajeReferencia.textContent = mensaje;
  }

  function actualizarDisponibilidadCombustible() {
    const tipoVehiculo = document.getElementById("vehicle-type").value;
    const usaCombustible =
      tipoVehiculo !== "electric" && tipoVehiculo !== "na";
    const combustible = document.getElementById("fuel-type");

    combustible.disabled = !usaCombustible;
    document.getElementById("fuel-hint").textContent = usaCombustible
      ? "Si no conoces el combustible, selecciona N/A."
      : "Para un vehículo eléctrico o N/A no se calcula emisión de auto.";
  }

  function mostrarResultado(resultado) {
    Object.entries(categorias).forEach(([nombre, id]) => {
      document.getElementById(`${id}-total`).textContent =
        `${formatoNumero(resultado.categorias[nombre], 2)} g`;
    });

    document.getElementById("total-grams").textContent =
      `${formatoNumero(resultado.totalGramos, 2)} g`;
    document.getElementById("total-kg").innerHTML =
      `${formatoNumero(resultado.totalKg, 2)} <span>kg CO₂</span>`;
    document.getElementById("converted-kg").textContent =
      `${formatoNumero(resultado.totalKg, 2)} kg`;

    const status = document.getElementById("result-status");
    const mensajeReferencia = document.getElementById("threshold-message");
    const comparacion = document.getElementById("comparison-step");

    status.classList.toggle("is-over", resultado.sobreReferencia);
    mensajeReferencia.classList.toggle("is-over", resultado.sobreReferencia);

    if (resultado.sobreReferencia) {
      const exceso = formatoNumero(resultado.excesoKg, 2);
      status.textContent = "Por encima de la referencia";
      mensajeReferencia.textContent =
        `Superas la referencia de ${formatoNumero(resultado.referenciaKg, 1)} kg en ${exceso} kg de CO₂ este mes.`;
      comparacion.textContent = `${exceso} kg por encima`;
    } else {
      status.textContent = "Dentro de lo sostenible";
      mensajeReferencia.textContent =
        "Referencia: 2,000 kg de CO₂ al año ÷ 12 ≈ 166.7 kg al mes por persona.";
      comparacion.textContent = "Dentro del límite";
    }
  }

  function programarCalculo() {
    actualizarDisponibilidadCombustible();
    window.clearTimeout(temporizador);
    solicitudActual += 1;
    const numeroSolicitud = solicitudActual;

    if (controlador) {
      controlador.abort();
      controlador = null;
    }

    temporizador = window.setTimeout(async function () {
      const nuevoControlador = new AbortController();
      controlador = nuevoControlador;

      try {
        const respuesta = await fetch("/api/huella-carbono/calcular", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(leerFormulario()),
          signal: nuevoControlador.signal,
        });
        const resultado = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(resultado.error || "La API rechazó el cálculo.");
        }

        if (numeroSolicitud === solicitudActual) {
          mostrarResultado(resultado);
        }
      } catch (error) {
        if (error.name !== "AbortError" && numeroSolicitud === solicitudActual) {
          mostrarError(error.message || "Revisa tu conexión e inténtalo de nuevo.");
        }
      } finally {
        if (controlador === nuevoControlador) {
          controlador = null;
        }
      }
    }, 100);
  }

  form.addEventListener("input", programarCalculo);
  form.addEventListener("change", programarCalculo);
  form.addEventListener("reset", function () {
    window.setTimeout(programarCalculo, 0);
  });
  const fechaActual = new Date();
  inputPeriodo.value = `${fechaActual.getFullYear()}-${String(fechaActual.getMonth() + 1).padStart(2, "0")}`;
  botonGuardar.addEventListener("click", guardarHuella);
  botonActualizar.addEventListener("click", () => cargarHistorial(token));
  window.addEventListener("pageshow", sincronizarSesion);
  sincronizarSesion();
  programarCalculo();
})();
