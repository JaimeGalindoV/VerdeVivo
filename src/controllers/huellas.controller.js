const HuellaCarbono = require("../models/huella-carbono.model");
const HttpError = require("../utils/HttpError");
const {
  calcularHuella,
  normalizarRespuestas,
} = require("../services/huella-carbono.service");

const CONSEJOS_POR_CATEGORIA = {
  avion:
    "Si es posible, sustituye vuelos cortos por videollamadas o alternativas terrestres.",
  autobus:
    "Agrupa tus traslados y combina el autobús con caminatas o bicicleta cuando sea viable.",
  auto:
    "Comparte el auto, combina trayectos o utiliza transporte público en recorridos donde sea viable.",
  tren:
    "Revisa si puedes combinar trayectos y evitar viajes que no sean necesarios.",
  alimentacion:
    "Planea tus comidas y revisa las porciones de los alimentos que más contribuyeron al aumento.",
  electrodomesticos:
    "Reduce las horas de uso de aire acondicionado y computadora, y apaga los aparatos que no utilices.",
  luz:
    "Apaga los focos en espacios vacíos y elige focos LED cuando necesites reemplazarlos.",
};

function leerCuerpo(req) {
  const cuerpo = req.body === undefined ? {} : req.body;

  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) {
    throw new HttpError(400, "Datos inválidos", [
      { campo: "body", mensaje: "Debe ser un objeto JSON" },
    ]);
  }

  return cuerpo;
}

function leerPeriodo(cuerpo) {
  const tieneAnio = cuerpo.anio !== undefined;
  const tieneMes = cuerpo.mes !== undefined;

  if (tieneAnio !== tieneMes) {
    throw new HttpError(400, "Envía anio y mes juntos", [
      { campo: tieneAnio ? "mes" : "anio", mensaje: "El periodo está incompleto" },
    ]);
  }

  const ahora = new Date();
  const anio = tieneAnio ? cuerpo.anio : ahora.getUTCFullYear();
  const mes = tieneMes ? cuerpo.mes : ahora.getUTCMonth() + 1;
  const detalles = [];

  if (!Number.isInteger(anio) || anio < 1900 || anio > 9999) {
    detalles.push({
      campo: "anio",
      mensaje: "Debe ser un año entero entre 1900 y 9999",
    });
  }

  if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
    detalles.push({ campo: "mes", mensaje: "Debe ser un entero entre 1 y 12" });
  }

  if (detalles.length > 0) {
    throw new HttpError(400, "El periodo no es válido", detalles);
  }

  return { anio, mes };
}

function comparar(actual, anterior) {
  if (!anterior) {
    return { comparacion: null, consejos: [] };
  }

  const diferenciaKg = Number((actual.totalKg - anterior.totalKg).toFixed(2));
  const tendencia =
    diferenciaKg > 0
      ? "aumento"
      : diferenciaKg < 0
        ? "disminucion"
        : "sin_cambio";
  const categoriasQueAumentaron = Object.entries(actual.categorias)
    .map(([categoria, gramos]) => ({
      categoria,
      aumento: gramos - (anterior.categorias[categoria] || 0),
    }))
    .filter(({ aumento }) => aumento > 0)
    .sort((a, b) => b.aumento - a.aumento)
    .slice(0, 3);

  const consejos =
    tendencia === "aumento"
      ? categoriasQueAumentaron.map(({ categoria }) => ({
          categoria,
          mensaje: CONSEJOS_POR_CATEGORIA[categoria],
        }))
      : [];

  if (tendencia === "aumento" && consejos.length === 0) {
    consejos.push({
      categoria: "general",
      mensaje:
        "Revisa el desglose por categoría e identifica qué actividades cambiaron más respecto a tu registro anterior.",
    });
  }

  return {
    comparacion: {
      periodoAnterior: { anio: anterior.anio, mes: anterior.mes },
      totalAnteriorKg: anterior.totalKg,
      diferenciaKg,
      porcentajeCambio:
        anterior.totalKg === 0
          ? null
          : Number(((diferenciaKg / anterior.totalKg) * 100).toFixed(2)),
      tendencia,
    },
    consejos,
  };
}

function formatearHuella(huella, anterior) {
  const datos = typeof huella.toObject === "function" ? huella.toObject() : huella;
  const { comparacion, consejos } = comparar(datos, anterior);

  return {
    _id: datos._id,
    periodo: { anio: datos.anio, mes: datos.mes },
    unidad: "g CO2",
    respuestas: datos.respuestas,
    categorias: datos.categorias,
    totalGramos: datos.totalGramos,
    totalKg: datos.totalKg,
    referenciaKg: datos.referenciaKg,
    comparacion,
    consejos,
    createdAt: datos.createdAt,
    updatedAt: datos.updatedAt,
  };
}

function buscarAnterior(usuario, huella) {
  return HuellaCarbono.findOne({
    usuario,
    $or: [
      { anio: { $lt: huella.anio } },
      { anio: huella.anio, mes: { $lt: huella.mes } },
    ],
  })
    .sort({ anio: -1, mes: -1 })
    .lean();
}

async function buscarPropiaOFallar(id, usuario) {
  const huella = await HuellaCarbono.findOne({ _id: id, usuario });

  if (!huella) {
    throw new HttpError(404, "Huella no encontrada");
  }

  return huella;
}

async function listar(req, res) {
  const registros = await HuellaCarbono.find({ usuario: req.usuario._id })
    .sort({ anio: 1, mes: 1, _id: 1 })
    .lean();
  const huellas = registros
    .map((huella, indice) =>
      formatearHuella(huella, indice > 0 ? registros[indice - 1] : null),
    )
    .reverse();

  res.json({ huellas });
}

async function crear(req, res) {
  const cuerpo = leerCuerpo(req);
  const { anio, mes } = leerPeriodo(cuerpo);
  const calculo = calcularHuella(cuerpo);
  const filtroPeriodo = { usuario: req.usuario._id, anio, mes };

  if (await HuellaCarbono.exists(filtroPeriodo)) {
    throw new HttpError(409, "Ya registraste tu huella para ese mes");
  }

  const huella = await HuellaCarbono.create({
    ...filtroPeriodo,
    respuestas: normalizarRespuestas(cuerpo),
    categorias: calculo.categorias,
    totalGramos: calculo.totalGramos,
    totalKg: calculo.totalKg,
    referenciaKg: calculo.referenciaKg,
  });
  const anterior = await buscarAnterior(req.usuario._id, huella);

  res.status(201).json({ huella: formatearHuella(huella, anterior) });
}

async function obtener(req, res) {
  const huella = await buscarPropiaOFallar(req.params.id, req.usuario._id);
  const anterior = await buscarAnterior(req.usuario._id, huella);

  res.json({ huella: formatearHuella(huella, anterior) });
}

async function actualizar(req, res) {
  const huella = await buscarPropiaOFallar(req.params.id, req.usuario._id);
  const respuestas = normalizarRespuestas(leerCuerpo(req), huella.respuestas.toObject());
  const calculo = calcularHuella(respuestas);

  huella.respuestas = respuestas;
  huella.categorias = calculo.categorias;
  huella.totalGramos = calculo.totalGramos;
  huella.totalKg = calculo.totalKg;
  huella.referenciaKg = calculo.referenciaKg;
  await huella.save();

  const anterior = await buscarAnterior(req.usuario._id, huella);

  res.json({ huella: formatearHuella(huella, anterior) });
}

async function eliminar(req, res) {
  const huella = await buscarPropiaOFallar(req.params.id, req.usuario._id);

  await huella.deleteOne();

  res.status(204).end();
}

module.exports = { listar, crear, obtener, actualizar, eliminar };
