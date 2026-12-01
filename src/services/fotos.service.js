const Centro = require("../models/centro.model");
const Foto = require("../models/foto.model");
const HttpError = require("../utils/HttpError");
const { borrarImagen } = require("./storage.service");

const MAX_FOTOS_POR_CENTRO = 10;

async function migrarFotoLegada(centro) {
  const legado = centro.foto;

  if (!legado || !legado.url || !legado.publicId) {
    return null;
  }

  const existente = await Foto.findOne({
    centro: centro._id,
    publicId: legado.publicId,
  });

  if (existente) {
    return existente;
  }

  const fotos = await Foto.find({ centro: centro._id, estado: "activa" }).sort({
    orden: -1,
    createdAt: -1,
  });

  if (fotos.length >= MAX_FOTOS_POR_CENTRO) {
    return null;
  }

  const orden = fotos.length ? fotos[0].orden + 1 : 0;
  const yaTienePrincipal = fotos.some((foto) => foto.esPrincipal);

  try {
    return await Foto.create({
      centro: centro._id,
      url: legado.url,
      publicId: legado.publicId,
      descripcion: "",
      orden,
      esPrincipal: !yaTienePrincipal,
    });
  } catch (error) {
    if (error.code === 11000) {
      return Foto.findOne({ centro: centro._id, publicId: legado.publicId });
    }

    throw error;
  }
}

async function sincronizarFotoCentro(centroId, foto) {
  const actualizacion = foto
    ? { $set: { foto: { url: foto.url, publicId: foto.publicId } } }
    : { $unset: { foto: 1 } };
  const resultado = await Centro.updateOne({ _id: centroId }, actualizacion);

  if (resultado.matchedCount === 0) {
    throw new HttpError(404, "Centro no encontrado");
  }
}

async function marcarFotoPrincipal(foto) {
  const destino = await Foto.findOne({
    _id: foto._id,
    centro: foto.centro,
    estado: "activa",
  });

  if (!destino) {
    throw new HttpError(404, "Foto no encontrada");
  }

  const anterior = await Foto.findOne({
    centro: destino.centro,
    estado: "activa",
    esPrincipal: true,
  });

  if (anterior && anterior._id.equals(destino._id)) {
    await sincronizarFotoCentro(destino.centro, destino);
    return destino;
  }

  try {
    if (anterior) {
      await Foto.updateOne(
        { _id: anterior._id },
        { $set: { esPrincipal: false } },
      );
    }

    destino.esPrincipal = true;
    await destino.save();
    await sincronizarFotoCentro(destino.centro, destino);

    return destino;
  } catch (error) {
    await Foto.updateOne(
      { _id: destino._id },
      { $set: { esPrincipal: false } },
    ).catch(() => {});

    if (anterior) {
      await Foto.updateOne(
        { _id: anterior._id },
        { $set: { esPrincipal: true } },
      ).catch(() => {});
    }

    await sincronizarFotoCentro(destino.centro, anterior).catch(() => {});
    throw error;
  }
}

async function adjuntarFotosPrincipales(centros) {
  if (!centros.length) {
    return [];
  }

  const planos = centros.map((centro) =>
    typeof centro.toObject === "function" ? centro.toObject() : centro,
  );
  const fotos = await Foto.find({
    centro: { $in: planos.map((centro) => centro._id) },
  })
    .select("centro url publicId esPrincipal estado")
    .lean();
  const porCentro = new Map();

  for (const foto of fotos) {
    const clave = String(foto.centro);
    const lista = porCentro.get(clave) || [];
    lista.push(foto);
    porCentro.set(clave, lista);
  }

  return planos.map((centro) => {
    const fotosCentro = porCentro.get(String(centro._id)) || [];
    const principal = fotosCentro.find(
      (foto) => foto.estado === "activa" && foto.esPrincipal,
    );

    return {
      ...centro,
      fotoPrincipal:
        principal || (fotosCentro.length ? null : centro.foto || null),
    };
  });
}

function formatearFoto(foto) {
  const centro = foto.centro && foto.centro._id ? foto.centro._id : foto.centro;

  return {
    _id: foto._id,
    centro,
    url: foto.url,
    descripcion: foto.descripcion,
    orden: foto.orden,
    esPrincipal: foto.esPrincipal,
    createdAt: foto.createdAt,
    updatedAt: foto.updatedAt,
  };
}

async function limpiarFotosDeCentro(centro) {
  const fotoLegada = centro.foto;
  await migrarFotoLegada(centro);

  const fotos = await Foto.find({ centro: centro._id }).lean();

  await Foto.updateMany(
    { centro: centro._id },
    { $set: { estado: "eliminando", esPrincipal: false } },
  );
  await sincronizarFotoCentro(centro._id, null);

  for (const foto of fotos) {
    await borrarImagen(foto.publicId);
    await Foto.deleteOne({ _id: foto._id });
  }

  if (
    fotoLegada &&
    fotoLegada.publicId &&
    !fotos.some((foto) => foto.publicId === fotoLegada.publicId)
  ) {
    await borrarImagen(fotoLegada.publicId);
  }
}

module.exports = {
  migrarFotoLegada,
  sincronizarFotoCentro,
  marcarFotoPrincipal,
  adjuntarFotosPrincipales,
  formatearFoto,
  limpiarFotosDeCentro,
};
