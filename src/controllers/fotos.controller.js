const Centro = require("../models/centro.model");
const Foto = require("../models/foto.model");
const HttpError = require("../utils/HttpError");
const {
  subirImagen: almacenarImagen,
  borrarImagen,
} = require("../services/storage.service");
const {
  migrarFotoLegada,
  sincronizarFotoCentro,
  marcarFotoPrincipal,
  formatearFoto,
} = require("../services/fotos.service");

const MAX_FOTOS_POR_CENTRO = 10;

async function buscarCentroOFallar(id) {
  const centro = await Centro.findById(id);

  if (!centro) {
    throw new HttpError(404, "Centro no encontrado");
  }

  return centro;
}

async function buscarFotoOFallar(id) {
  const foto = await Foto.findOne({ _id: id, estado: "activa" });

  if (!foto) {
    throw new HttpError(404, "Foto no encontrada");
  }

  return foto;
}

async function limpiarSubida(publicId) {
  try {
    await borrarImagen(publicId);
  } catch {
    console.error(
      "No se pudo limpiar un archivo de Cloudinary tras fallar su registro:",
      publicId,
    );
  }
}

async function listarDeCentro(req, res) {
  const centro = await buscarCentroOFallar(req.params.id);
  const fotos = await Foto.find({ centro: centro._id, estado: "activa" }).sort({
    orden: 1,
    createdAt: 1,
    _id: 1,
  });
  const fotosFormateadas = fotos.map(formatearFoto);

  if (
    centro.foto &&
    centro.foto.url &&
    centro.foto.publicId &&
    !fotos.some((foto) => foto.publicId === centro.foto.publicId)
  ) {
    fotosFormateadas.unshift({
      _id: null,
      centro: centro._id,
      url: centro.foto.url,
      descripcion: "",
      orden: 0,
      esPrincipal: true,
      createdAt: centro.createdAt,
      updatedAt: centro.updatedAt,
    });
  }

  res.json({ fotos: fotosFormateadas });
}

async function crear(req, res) {
  const centro = await buscarCentroOFallar(req.params.id);

  if (!req.file) {
    throw new HttpError(400, "Falta la imagen");
  }

  await migrarFotoLegada(centro);

  if (await Foto.exists({ centro: centro._id, estado: "eliminando" })) {
    throw new HttpError(
      409,
      "La galería está en proceso de limpieza; inténtalo de nuevo",
    );
  }

  const fotosExistentes = await Foto.find({
    centro: centro._id,
    estado: "activa",
  }).sort({ orden: -1, createdAt: -1 });
  const fotoLegadaSinMigrar =
    centro.foto &&
    centro.foto.publicId &&
    !(await Foto.exists({
      centro: centro._id,
      publicId: centro.foto.publicId,
    }));

  if (
    fotosExistentes.length + (fotoLegadaSinMigrar ? 1 : 0) >=
    MAX_FOTOS_POR_CENTRO
  ) {
    throw new HttpError(409, "El centro ya alcanzó el límite de 10 fotos");
  }

  const principal = fotosExistentes.find((foto) => foto.esPrincipal);
  const resultado = await almacenarImagen(req.file.buffer);
  let foto;

  try {
    foto = await Foto.create({
      centro: centro._id,
      url: resultado.url,
      publicId: resultado.publicId,
      descripcion: req.body && req.body.descripcion ? req.body.descripcion : "",
      orden: fotosExistentes.length ? fotosExistentes[0].orden + 1 : 0,
      esPrincipal: !principal,
    });

    if (foto.esPrincipal) {
      await sincronizarFotoCentro(centro._id, foto);
    }
  } catch (error) {
    if (foto) {
      await Foto.deleteOne({ _id: foto._id }).catch(() => {});
    }

    await limpiarSubida(resultado.publicId);
    throw error;
  }

  res.status(201).json({ foto: formatearFoto(foto) });
}

async function obtener(req, res) {
  const foto = await buscarFotoOFallar(req.params.id);

  res.json({ foto: formatearFoto(foto) });
}

async function actualizar(req, res) {
  let foto = await buscarFotoOFallar(req.params.id);
  const cuerpo = req.body || {};

  if (
    cuerpo.esPrincipal !== undefined &&
    typeof cuerpo.esPrincipal !== "boolean"
  ) {
    throw new HttpError(400, "esPrincipal debe ser verdadero o falso");
  }

  if (cuerpo.esPrincipal === false && foto.esPrincipal) {
    throw new HttpError(400, "El centro debe conservar una foto principal");
  }

  for (const campo of ["descripcion", "orden"]) {
    if (cuerpo[campo] !== undefined) {
      foto.set(campo, cuerpo[campo]);
    }
  }

  await foto.save();

  if (cuerpo.esPrincipal === true) {
    foto = await marcarFotoPrincipal(foto);
  }

  res.json({ foto: formatearFoto(foto) });
}

async function restaurarFoto(foto, eraPrincipal) {
  await Foto.updateOne(
    { _id: foto._id },
    { $set: { estado: "activa", esPrincipal: false } },
  );

  if (eraPrincipal) {
    const restaurada = await Foto.findById(foto._id);
    await marcarFotoPrincipal(restaurada);
  }
}

async function eliminar(req, res) {
  const foto = await Foto.findById(req.params.id);

  if (!foto) {
    throw new HttpError(404, "Foto no encontrada");
  }

  const estabaActiva = foto.estado === "activa";
  const eraPrincipal = estabaActiva && foto.esPrincipal;
  let siguiente;

  if (eraPrincipal) {
    siguiente = await Foto.findOne({
      centro: foto.centro,
      _id: { $ne: foto._id },
      estado: "activa",
    }).sort({ orden: 1, createdAt: 1, _id: 1 });
  }

  if (estabaActiva) {
    try {
      await Foto.updateOne(
        { _id: foto._id },
        { $set: { estado: "eliminando", esPrincipal: false } },
      );

      if (eraPrincipal) {
        if (siguiente) {
          await marcarFotoPrincipal(siguiente);
        } else {
          await sincronizarFotoCentro(foto.centro, null);
        }
      }
    } catch (error) {
      await restaurarFoto(foto, eraPrincipal).catch(() => {});
      throw error;
    }
  }

  try {
    await borrarImagen(foto.publicId);
  } catch (error) {
    if (estabaActiva) {
      await restaurarFoto(foto, eraPrincipal).catch(() => {});
    }

    throw error;
  }

  await Foto.deleteOne({ _id: foto._id });

  res.status(204).end();
}

module.exports = {
  listarDeCentro,
  crear,
  obtener,
  actualizar,
  eliminar,
};
