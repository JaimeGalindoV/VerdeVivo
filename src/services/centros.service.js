const mongoose = require("mongoose");
const Material = require("../models/material.model");
const Centro = require("../models/centro.model");
const HttpError = require("../utils/HttpError");
const { adjuntarFotosPrincipales } = require("./fotos.service");

const RADIO_TIERRA_KM = 6371;

// Origen de la búsqueda cuando el usuario no comparte su ubicación: centro de Guadalajara.
const ORIGEN_PREDETERMINADO = Object.freeze({ lat: 20.6767, lng: -103.3475 });

const COLLATION_NOMBRE = { locale: "es", strength: 1 };
const ES_OBJECT_ID = /^[0-9a-f]{24}$/i;

function aNumero(valor) {
  if (valor === undefined || valor === null || valor === "") {
    return undefined;
  }

  return Number(valor);
}

/**
 * Lee lat y lng de un objeto (query o body).
 * Regresa { lat, lng }, o null si no llega ninguno.
 * Lanza HttpError 400 si llega solo uno o están fuera de rango.
 */
function leerCoordenadas(origen = {}) {
  const lat = aNumero(origen.lat);
  const lng = aNumero(origen.lng);

  if (lat === undefined && lng === undefined) {
    return null;
  }

  if (lat === undefined || lng === undefined) {
    throw new HttpError(400, "Envía lat y lng juntos");
  }

  if (
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lng) ||
    lng < -180 ||
    lng > 180
  ) {
    throw new HttpError(
      400,
      "Las coordenadas no son válidas: lat va de -90 a 90 y lng de -180 a 180",
    );
  }

  return { lat, lng };
}

/**
 * Valida una lista de ids de materiales: bien formados y existentes.
 * Regresa la lista sin repetidos.
 */
async function validarMateriales(ids) {
  if (!Array.isArray(ids)) {
    throw new HttpError(400, "Datos inválidos", [
      { campo: "materiales", mensaje: "Debe ser una lista de identificadores" },
    ]);
  }

  const unicos = [...new Set(ids.map(String))];
  const malFormados = unicos.filter(
    (id) => !mongoose.Types.ObjectId.isValid(id),
  );

  if (malFormados.length > 0) {
    throw new HttpError(
      400,
      "Algún material no es válido",
      malFormados.map((id) => ({ campo: "materiales", valor: id })),
    );
  }

  const existentes = await Material.find({ _id: { $in: unicos } }).distinct(
    "_id",
  );
  const existentesTexto = new Set(existentes.map(String));
  const faltantes = unicos.filter((id) => !existentesTexto.has(id));

  if (faltantes.length > 0) {
    throw new HttpError(
      400,
      "Algún material no existe",
      faltantes.map((id) => ({ campo: "materiales", valor: id })),
    );
  }

  return unicos;
}

function aPunto({ lat, lng }) {
  return { type: "Point", coordinates: [lng, lat] };
}

function distanciaKm(desde, hasta) {
  const rad = (grados) => (grados * Math.PI) / 180;
  const dLat = rad(hasta.lat - desde.lat);
  const dLng = rad(hasta.lng - desde.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(desde.lat)) *
      Math.cos(rad(hasta.lat)) *
      Math.sin(dLng / 2) ** 2;

  return 2 * RADIO_TIERRA_KM * Math.asin(Math.sqrt(a));
}

function redondear1(valor) {
  return Math.round(valor * 10) / 10;
}

/**
 * Da a un centro el formato público de la API.
 * - origen { lat, lng }: agrega distanciaKm (null si el centro no tiene ubicación).
 * - distanciaM: distancia ya calculada (p. ej. por $geoNear), tiene prioridad sobre origen.
 * - favoritos: Set de ids de centros favoritos del usuario; agrega esFavorito.
 */
function formatearCentro(centro, { origen, distanciaM, favoritos } = {}) {
  const coordenadasGeo = centro.ubicacion && centro.ubicacion.coordinates;
  const coordenadas = coordenadasGeo
    ? { lat: coordenadasGeo[1], lng: coordenadasGeo[0] }
    : null;

  const resultado = {
    _id: centro._id,
    nombre: centro.nombre,
    descripcion: centro.descripcion,
    direccion: centro.direccion || null,
    municipio: centro.municipio || null,
    telefonos: centro.telefonos || [],
    web: centro.web || null,
    horario: centro.horario || null,
    materiales: (centro.materiales || []).map((material) => ({
      _id: material._id,
      nombre: material.nombre,
    })),
    foto:
      (Object.prototype.hasOwnProperty.call(centro, "fotoPrincipal")
        ? centro.fotoPrincipal
        : centro.foto
      )?.url || null,
    coordenadas,
    mapsUrl: coordenadas
      ? `https://www.google.com/maps/search/?api=1&query=${coordenadas.lat},${coordenadas.lng}`
      : null,
  };

  if (distanciaM !== undefined) {
    resultado.distanciaKm = coordenadas ? redondear1(distanciaM / 1000) : null;
  } else if (origen) {
    resultado.distanciaKm = coordenadas
      ? redondear1(distanciaKm(origen, coordenadas))
      : null;
  }

  if (favoritos) {
    resultado.esFavorito = favoritos.has(String(centro._id));
  }

  return resultado;
}

/**
 * Lee el filtro de materiales de la query: "id1,id2,id3" o el parámetro repetido.
 * Acepta cualquier cantidad de materiales; ignora vacíos y repetidos.
 * Regresa una lista de ObjectId (vacía si no hay filtro). Lanza 400 si algún id está mal formado.
 */
function leerFiltroMateriales(valor) {
  if (valor === undefined) {
    return [];
  }

  const ids = [
    ...new Set(
      []
        .concat(valor)
        .flatMap((parte) => String(parte).split(","))
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ];

  const malFormados = ids.filter((id) => !ES_OBJECT_ID.test(id));

  if (malFormados.length > 0) {
    throw new HttpError(
      400,
      "Algún material del filtro no es válido",
      malFormados.map((id) => ({ campo: "materiales", valor: id })),
    );
  }

  return ids.map((id) => new mongoose.Types.ObjectId(id));
}

/**
 * Busca centros ordenados del más cercano al más lejano a `origen`.
 * Con `materiales`, solo regresa los centros que reciben TODOS esos materiales (filtro AND).
 * Los centros sin ubicación que cumplen el filtro van al final, ordenados por nombre, con distanciaKm null.
 */
async function buscarCentros({ origen, materiales = [], favoritos } = {}) {
  const filtro =
    materiales.length > 0 ? { materiales: { $all: materiales } } : {};

  const conUbicacion = await Centro.aggregate([
    {
      $geoNear: {
        near: { type: "Point", coordinates: [origen.lng, origen.lat] },
        distanceField: "distanciaM",
        spherical: true,
        query: filtro,
      },
    },
  ]);

  const sinUbicacion = await Centro.find({
    ...filtro,
    "ubicacion.coordinates": { $exists: false },
  })
    .collation(COLLATION_NOMBRE)
    .sort({ nombre: 1 })
    .lean();

  await Centro.populate(conUbicacion, { path: "materiales", select: "nombre" });
  await Centro.populate(sinUbicacion, { path: "materiales", select: "nombre" });

  const [conFotoPrincipal, sinFotoPrincipal] = await Promise.all([
    adjuntarFotosPrincipales(conUbicacion),
    adjuntarFotosPrincipales(sinUbicacion),
  ]);

  return [
    ...conFotoPrincipal.map((centro) =>
      formatearCentro(centro, { distanciaM: centro.distanciaM, favoritos }),
    ),
    ...sinFotoPrincipal.map((centro) =>
      formatearCentro(centro, { origen, favoritos }),
    ),
  ];
}

module.exports = {
  ORIGEN_PREDETERMINADO,
  leerFiltroMateriales,
  buscarCentros,
  leerCoordenadas,
  validarMateriales,
  aPunto,
  distanciaKm,
  formatearCentro,
};
