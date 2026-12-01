(function () {
  const form = document.getElementById("carbon-form");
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
  programarCalculo();
})();
