const { randomUUID } = require("crypto");
const Centro = require("../models/centro.model");
const Foto = require("../models/foto.model");
const HttpError = require("../utils/HttpError");
const {
  subirImagen: almacenarImagen,
  borrarImagen,
} = require("../services/storage.service");
const {
  migrarFotoLegada,
  asegurarEspaciosFotos,
  reservarFoto,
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
  await migrarFotoLegada(centro);
  await Foto.updateMany(
    { centro: centro._id, estado: "eliminando", cupo: { $exists: true } },
    { $unset: { cupo: 1 } },
  );
  const filtro = { centro: centro._id };
  if (req.usuario?.rol !== "admin") {
    filtro.estado = "activa";
  }
  const fotos = await Foto.find(filtro).sort({
    orden: 1,
    createdAt: 1,
    _id: 1,
  });
  res.json({ fotos: fotos.map(formatearFoto) });
}

async function crear(req, res) {
  const centro = await buscarCentroOFallar(req.params.id);

  if (!req.file) {
    throw new HttpError(400, "Falta la imagen");
  }

  const descripcion =
    req.body && typeof req.body.descripcion === "string"
      ? req.body.descripcion.trim()
      : "";
  if (
    req.body?.descripcion !== undefined &&
    typeof req.body.descripcion !== "string"
  ) {
    throw new HttpError(400, "La descripción debe ser texto");
  }
  if (descripcion.length > 500) {
    throw new HttpError(400, "La descripción no debe pasar de 500 caracteres");
  }

  await migrarFotoLegada(centro);
  await asegurarEspaciosFotos(centro._id);
  const fotosExistentes = await Foto.find({
    centro: centro._id,
    estado: "activa",
  }).sort({ orden: -1, createdAt: -1 });
  const reserva = await reservarFoto(centro._id, {
    reservationId: randomUUID(),
    descripcion,
    orden: fotosExistentes.length ? fotosExistentes[0].orden + 1 : 0,
  });
  if (!reserva) {
    throw new HttpError(409, "El centro ya alcanzó el límite de 10 fotos");
  }

  let resultado;
  let foto;

  try {
    resultado = await almacenarImagen(req.file.buffer);
    foto = await Foto.findOneAndUpdate(
      { _id: reserva._id, estado: "subiendo" },
      {
        $set: {
          url: resultado.url,
          publicId: resultado.publicId,
          estado: "activa",
        },
      },
      { new: true, runValidators: true },
    );
    if (!foto) {
      throw new Error("Se perdió la reserva de la foto");
    }

    const principal = await Foto.findOne({
      centro: centro._id,
      estado: "activa",
      esPrincipal: true,
    });
    if (!principal) {
      try {
        foto = await marcarFotoPrincipal(foto);
      } catch (error) {
        const principalActual = await Foto.findOne({
          centro: centro._id,
          estado: "activa",
          esPrincipal: true,
        });
        if (!principalActual) throw error;
      }
    }
  } catch (error) {
    await Foto.deleteOne({ _id: reserva._id }).catch((cleanupError) => {
      console.error(
        "No se pudo limpiar la reserva de una foto fallida:",
        cleanupError,
      );
    });
    if (resultado) {
      await limpiarSubida(resultado.publicId);
    }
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

async function restaurarFoto(foto, eraPrincipal, cupoLiberado) {
  if (cupoLiberado) {
    let restaurada = false;
    for (let cupo = 0; cupo < MAX_FOTOS_POR_CENTRO; cupo += 1) {
      try {
        const resultado = await Foto.updateOne(
          { _id: foto._id, estado: "eliminando", cupo: { $exists: false } },
          { $set: { estado: "activa", cupo, esPrincipal: false } },
        );
        if (resultado.modifiedCount === 1) {
          restaurada = true;
          break;
        }
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
    if (!restaurada) return false;
  } else {
    await Foto.updateOne(
      { _id: foto._id, estado: "eliminando" },
      { $set: { estado: "activa", esPrincipal: false } },
    );
  }

  if (eraPrincipal) {
    const restaurada = await Foto.findById(foto._id);
    await marcarFotoPrincipal(restaurada);
  }
  return true;
}

async function repararFotoPrincipalLegada(foto) {
  const centro = await Centro.findById(foto.centro);
  if (centro?.foto?.publicId !== foto.publicId) return;

  let principal = await Foto.findOne({
    centro: foto.centro,
    estado: "activa",
    esPrincipal: true,
  });
  if (!principal) {
    principal = await Foto.findOne({
      centro: foto.centro,
      estado: "activa",
      _id: { $ne: foto._id },
    }).sort({ orden: 1, createdAt: 1, _id: 1 });
    if (principal) principal = await marcarFotoPrincipal(principal);
  }
  await sincronizarFotoCentro(foto.centro, principal);
}

async function eliminar(req, res) {
  let foto = await Foto.findById(req.params.id);

  if (!foto) {
    throw new HttpError(404, "Foto no encontrada");
  }

  let estabaActiva = foto.estado === "activa";
  let cupoLiberado = false;
  const eraPrincipal = estabaActiva && foto.esPrincipal;
  let siguiente;

  if (estabaActiva) {
    const centro = await buscarCentroOFallar(foto.centro);
    await migrarFotoLegada(centro);

    if (eraPrincipal) {
      siguiente = await Foto.findOne({
        centro: foto.centro,
        _id: { $ne: foto._id },
        estado: "activa",
      }).sort({ orden: 1, createdAt: 1, _id: 1 });
    }

    const marcada = await Foto.findOneAndUpdate(
      { _id: foto._id, estado: "activa" },
      {
        $set: { estado: "eliminando", esPrincipal: false },
        $unset: { cupo: 1 },
      },
      { new: true },
    );

    if (marcada) {
      foto = marcada;
      cupoLiberado = true;
    } else {
      foto = await Foto.findById(req.params.id);
      estabaActiva = false;
    }
  }

  if (foto.estado === "eliminando") {
    await repararFotoPrincipalLegada(foto);
  }

  if (cupoLiberado || (estabaActiva && foto.estado === "eliminando")) {
    try {
      if (eraPrincipal) {
        if (siguiente) {
          await marcarFotoPrincipal(siguiente);
        } else {
          await sincronizarFotoCentro(foto.centro, null);
        }
      }
    } catch (error) {
      await restaurarFoto(foto, eraPrincipal, cupoLiberado).catch(
        (restoreError) => {
          console.error("No se pudo restaurar la foto principal:", restoreError);
        },
      );
      throw error;
    }
  }

  try {
    await borrarImagen(foto.publicId);
  } catch (error) {
    if (cupoLiberado) {
      await restaurarFoto(foto, eraPrincipal, true).catch((restoreError) => {
        console.error(
          "No se pudo restaurar la foto después del fallo de Cloudinary:",
          restoreError,
        );
      });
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
