const Favorito = require('../models/favorito.model');

/**
 * Regresa un Set con los ids (texto) de los centros favoritos del usuario,
 * o undefined si no hay usuario (así formatearCentro no agrega esFavorito).
 */
async function idsCentrosFavoritos(usuario) {
    if (!usuario) {
        return undefined;
    }

    const centros = await Favorito.find({ usuario: usuario._id }).distinct('centro');

    return new Set(centros.map(String));
}

function borrarFavoritosDeCentro(centroId) {
    return Favorito.deleteMany({ centro: centroId });
}

module.exports = {
    idsCentrosFavoritos,
    borrarFavoritosDeCentro
};
