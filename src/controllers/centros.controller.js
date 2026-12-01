const Centro = require("../models/centro.model");
const Reporte = require("../models/reporte.model");
const {
  adjuntarFotosPrincipales,
  limpiarFotosDeCentro,
} = require("../services/fotos.service");
const HttpError = require("../utils/HttpError");
const { geocodificar } = require("../services/geocoding.service");
const {
  idsCentrosFavoritos,
  borrarFavoritosDeCentro,
} = require("../services/favoritos.service");
const {
  leerCoordenadas,
  validarMateriales,
  aPunto,
  formatearCentro,
  leerFiltroMateriales,
  buscarCentros,
  ORIGEN_PREDETERMINADO,
} = require("../services/centros.service");

const CAMPOS_TEXTO = [
  "nombre",
  "descripcion",
  "direccion",
  "municipio",
  "web",
  "horario",
];
const CAMPOS_OBLIGATORIOS = ["nombre", "descripcion"];

const vacio = (valor) =>
  valor === null || (typeof valor === "string" && valor.trim() === "");

/**
 * Copia al centro los campos editables que llegan en el cuerpo.
 * En los campos opcionales, null o "" borran el valor.
 */
function aplicarCampos(centro, cuerpo) {
  for (const campo of CAMPOS_TEXTO) {
    if (cuerpo[campo] === undefined) {
      continue;
    }

    if (vacio(cuerpo[campo]) && !CAMPOS_OBLIGATORIOS.includes(campo)) {
      centro.set(campo, undefined);
    } else {
      centro.set(campo, cuerpo[campo]);
    }
  }

  if (cuerpo.telefonos !== undefined) {
    centro.set("telefonos", cuerpo.telefonos === null ? [] : cuerpo.telefonos);
  }
}

/**
 * Asigna la ubicacion del centro:
 * - lat/lng explícitos: se usan tal cual.
 * - sin dirección: el centro queda sin ubicación.
 * - con dirección: se geocodifica (422 si Nominatim no la encuentra).
 */
async function asignarUbicacion(centro, coordenadas) {
  if (coordenadas) {
    centro.ubicacion = aPunto(coordenadas);
    return;
  }

  if (!centro.direccion) {
    centro.ubicacion = undefined;
    return;
  }

  const encontradas = await geocodificar(centro.direccion, centro.municipio);

  if (!encontradas) {
    throw new HttpError(
      422,
      "No se encontró la dirección; revísala o envía lat y lng",
    );
  }

  centro.ubicacion = aPunto(encontradas);
}

async function responderCentro(res, status, centro) {
  await centro.populate("materiales", "nombre");
  const [centroConFoto] = await adjuntarFotosPrincipales([centro]);

  res.status(status).json({ centro: formatearCentro(centroConFoto) });
}

async function buscarOFallar(id) {
  const centro = await Centro.findById(id);

  if (!centro) {
    throw new HttpError(404, "Centro no encontrado");
  }

  return centro;
}

async function listar(req, res) {
  const coordenadas = leerCoordenadas(req.query);
  const materiales = leerFiltroMateriales(req.query.materiales);
  const origen = coordenadas || ORIGEN_PREDETERMINADO;

  // Con sesión, cada centro trae esFavorito; sin sesión, el campo no aparece.
  const favoritos = await idsCentrosFavoritos(req.usuario);
  const centros = await buscarCentros({ origen, materiales, favoritos });

  res.json({
    origen: { lat: origen.lat, lng: origen.lng, predeterminado: !coordenadas },
    total: centros.length,
    centros,
  });
}

async function obtener(req, res) {
  const origen = leerCoordenadas(req.query);
  const centro = await Centro.findById(req.params.id).populate(
    "materiales",
    "nombre",
  );

  if (!centro) {
    throw new HttpError(404, "Centro no encontrado");
  }

  const favoritos = await idsCentrosFavoritos(req.usuario);
  const [centroConFoto] = await adjuntarFotosPrincipales([centro]);

  res.json({
    centro: formatearCentro(centroConFoto, {
      origen: origen || undefined,
      favoritos,
    }),
  });
}

async function crear(req, res) {
  const cuerpo = req.body || {};
  const coordenadas = leerCoordenadas(cuerpo);
  const centro = new Centro();

  aplicarCampos(centro, cuerpo);

  if (cuerpo.materiales !== undefined) {
    centro.materiales = await validarMateriales(cuerpo.materiales);
  }

  // Se valida antes de llamar a Nominatim para no gastar llamadas con datos inválidos.
  await centro.validate();
  await asignarUbicacion(centro, coordenadas);
  await centro.save();

  await responderCentro(res, 201, centro);
}

async function actualizar(req, res) {
  const cuerpo = req.body || {};
  const coordenadas = leerCoordenadas(cuerpo);
  const centro = await buscarOFallar(req.params.id);

  const direccionAntes = centro.direccion;
  const municipioAntes = centro.municipio;

  aplicarCampos(centro, cuerpo);

  if (cuerpo.materiales !== undefined) {
    centro.materiales =
      cuerpo.materiales === null
        ? []
        : await validarMateriales(cuerpo.materiales);
  }

  await centro.validate();

  const cambioLugar =
    centro.direccion !== direccionAntes || centro.municipio !== municipioAntes;

  if (coordenadas || cambioLugar) {
    await asignarUbicacion(centro, coordenadas);
  }

  await centro.save();

  await responderCentro(res, 200, centro);
}

async function eliminar(req, res) {
  const centro = await buscarOFallar(req.params.id);

  await limpiarFotosDeCentro(centro);
  await Reporte.deleteMany({ centro: centro._id });
  await centro.deleteOne();
  await borrarFavoritosDeCentro(centro._id);
  // TODO(tarea 08): borrar la foto del centro en Cloudinary.

  res.status(204).end();
}

module.exports = {
  listar,
  obtener,
  crear,
  actualizar,
  eliminar,
};
