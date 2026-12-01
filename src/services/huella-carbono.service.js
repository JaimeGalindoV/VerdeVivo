const HttpError = require("../utils/HttpError");

const REFERENCIA_KG = 166.7;
const FACTORES = Object.freeze({
  gasolina: 23,
  diesel: 26.1,
  combustibleNa: 24.7,
  autoHibrido: 0.66,
  avion: 100000,
  autobus: 520,
  tren: 56,
  papa: 18.15,
  leche: 3200,
  pescado: 600,
  pollo: 1050,
  cerdo: 5878.5,
  res: 8850,
  focoLed: 516.6,
  focoAhorrador: 1250,
  focoIncandescente: 5166,
  aireAcondicionado: 0.0120813,
  videojuego: 679.92,
  celular: 7083.34,
  television: 5875,
  tablet: 7083.34,
  computadora: 143,
  refrigerador: 13416.67,
  lavavajillas: 5000,
  microondas: 697.92,
  lavadora: 5166.67,
  horno: 697.92,
  aspiradora: 697.92,
});

const CAMPOS_NUMERICOS = [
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
const CAMPOS_BOOLEANOS = [
  "refrigerator",
  "dishwasher",
  "microwave",
  "washer",
  "oven",
  "vacuum",
];
const TIPOS_VEHICULO = ["normal", "hybrid", "electric", "na"];
const TIPOS_COMBUSTIBLE = ["gasoline", "diesel", "na"];

function normalizarRespuestas(entrada, base = {}) {
  if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) {
    throw new HttpError(400, "Datos inválidos", [
      { campo: "body", mensaje: "Debe ser un objeto JSON" },
    ]);
  }

  const valores = { ...base, ...entrada };
  const detalles = [];
  const datos = {
    vehicleType: valores.vehicleType === undefined ? "normal" : valores.vehicleType,
    fuelType: valores.fuelType === undefined ? "gasoline" : valores.fuelType,
  };

  if (!TIPOS_VEHICULO.includes(datos.vehicleType)) {
    detalles.push({
      campo: "vehicleType",
      mensaje: `Debe ser uno de: ${TIPOS_VEHICULO.join(", ")}`,
    });
  }

  if (!TIPOS_COMBUSTIBLE.includes(datos.fuelType)) {
    detalles.push({
      campo: "fuelType",
      mensaje: `Debe ser uno de: ${TIPOS_COMBUSTIBLE.join(", ")}`,
    });
  }

  for (const campo of CAMPOS_NUMERICOS) {
    const valor = valores[campo] === undefined ? 0 : valores[campo];

    if (typeof valor !== "number" || !Number.isFinite(valor)) {
      detalles.push({ campo, mensaje: "Debe ser un número finito" });
      continue;
    }

    datos[campo] = Math.max(0, valor);
  }

  for (const campo of CAMPOS_BOOLEANOS) {
    const valor = valores[campo] === undefined ? false : valores[campo];

    if (typeof valor !== "boolean") {
      detalles.push({ campo, mensaje: "Debe ser verdadero o falso" });
      continue;
    }

    datos[campo] = valor;
  }

  if (detalles.length > 0) {
    throw new HttpError(400, "Datos inválidos", detalles);
  }

  return datos;
}

function redondear(valor) {
  return Number(valor.toFixed(2));
}

function calcularHuella(entrada) {
  const datos = normalizarRespuestas(entrada);
  const factorAuto =
    datos.fuelType === "gasoline"
      ? FACTORES.gasolina
      : datos.fuelType === "diesel"
        ? FACTORES.diesel
        : FACTORES.combustibleNa;
  const auto =
    datos.vehicleType === "electric" || datos.vehicleType === "na"
      ? 0
      : datos.carKm *
        factorAuto *
        (datos.vehicleType === "hybrid" ? FACTORES.autoHibrido : 1);

  const categorias = {
    avion: datos.planeHours * FACTORES.avion,
    autobus: datos.busKm * FACTORES.autobus,
    auto,
    tren: datos.trainKm * FACTORES.tren,
    alimentacion:
      datos.potato * FACTORES.papa +
      datos.milk * FACTORES.leche +
      datos.fish * FACTORES.pescado +
      datos.chicken * FACTORES.pollo +
      datos.pork * FACTORES.cerdo +
      datos.beef * FACTORES.res,
    electrodomesticos:
      (datos.refrigerator ? FACTORES.refrigerador : 0) +
      (datos.dishwasher ? FACTORES.lavavajillas : 0) +
      (datos.microwave ? FACTORES.microondas : 0) +
      (datos.washer ? FACTORES.lavadora : 0) +
      (datos.oven ? FACTORES.horno : 0) +
      (datos.vacuum ? FACTORES.aspiradora : 0) +
      datos.acHours * FACTORES.aireAcondicionado +
      datos.gamingDevices * FACTORES.videojuego +
      datos.phones * FACTORES.celular +
      datos.televisions * FACTORES.television +
      datos.tablets * FACTORES.tablet +
      datos.computerHours * FACTORES.computadora,
    luz:
      datos.ledBulbs * FACTORES.focoLed +
      datos.efficientBulbs * FACTORES.focoAhorrador +
      datos.incandescentBulbs * FACTORES.focoIncandescente,
  };
  const totalGramos = Object.values(categorias).reduce(
    (total, categoria) => total + categoria,
    0,
  );

  if (!Number.isFinite(totalGramos)) {
    throw new HttpError(400, "Las cantidades son demasiado grandes para calcular");
  }

  const limiteGramos = REFERENCIA_KG * 1000;
  const sobreReferencia = totalGramos > limiteGramos;

  return {
    periodo: "mensual",
    unidad: "g CO2",
    categorias: Object.fromEntries(
      Object.entries(categorias).map(([nombre, valor]) => [
        nombre,
        redondear(valor),
      ]),
    ),
    totalGramos: redondear(totalGramos),
    totalKg: redondear(totalGramos / 1000),
    referenciaKg: REFERENCIA_KG,
    sobreReferencia,
    excesoKg: sobreReferencia
      ? redondear((totalGramos - limiteGramos) / 1000)
      : 0,
  };
}

module.exports = { calcularHuella, normalizarRespuestas };
