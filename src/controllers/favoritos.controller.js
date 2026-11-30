const mongoose = require('mongoose');
const Favorito = require('../models/favorito.model');
const Centro = require('../models/centro.model');
const HttpError = require('../utils/HttpError');

const CAMPOS_CENTRO = 'nombre direccion municipio';

const vacio = valor => valor === null || (typeof valor === 'string' && valor.trim() === '');

function formatearFavorito(favorito) {
    const { _id, centro, nota, createdAt, updatedAt } = favorito.toObject();

    return { _id, centro, nota: nota || null, createdAt, updatedAt };
}

/**
 * Busca un favorito del usuario actual. Uno de otro usuario responde 404, igual que uno inexistente.
 */
async function buscarPropioOFallar(id, usuario) {
    const favorito = await Favorito.findOne({ _id: id, usuario: usuario._id });

    if (!favorito) {
        throw new HttpError(404, 'Favorito no encontrado');
    }

    return favorito;
}

async function responderFavorito(res, status, favorito) {
    await favorito.populate('centro', CAMPOS_CENTRO);

    res.status(status).json({ favorito: formatearFavorito(favorito) });
}

async function listar(req, res) {
    const favoritos = await Favorito.find({ usuario: req.usuario._id })
        .sort({ createdAt: -1, _id: -1 })
        .populate('centro', CAMPOS_CENTRO);

    res.json({ favoritos: favoritos.map(formatearFavorito) });
}

async function obtener(req, res) {
    const favorito = await buscarPropioOFallar(req.params.id, req.usuario);

    await responderFavorito(res, 200, favorito);
}

async function crear(req, res) {
    const { centro, nota } = req.body || {};

    if (centro === undefined || centro === null || centro === '') {
        throw new HttpError(400, 'Datos inválidos', [{ campo: 'centro', mensaje: 'El centro es obligatorio' }]);
    }

    if (!mongoose.Types.ObjectId.isValid(centro)) {
        throw new HttpError(400, 'El identificador del centro no es válido');
    }

    if (!(await Centro.exists({ _id: centro }))) {
        throw new HttpError(404, 'Centro no encontrado');
    }

    if (await Favorito.exists({ usuario: req.usuario._id, centro })) {
        throw new HttpError(409, 'Este centro ya está en tus favoritos');
    }

    // El usuario siempre sale del token, nunca del cuerpo.
    // Si dos peticiones llegan a la vez, el índice único responde 409 desde el errorHandler.
    const favorito = await Favorito.create({
        usuario: req.usuario._id,
        centro,
        nota: vacio(nota) ? undefined : nota
    });

    await responderFavorito(res, 201, favorito);
}

async function actualizar(req, res) {
    const favorito = await buscarPropioOFallar(req.params.id, req.usuario);
    const { nota } = req.body || {};

    // Solo se puede cambiar la nota; null o "" la borran.
    if (nota !== undefined) {
        favorito.set('nota', vacio(nota) ? undefined : nota);
    }

    await favorito.save();

    await responderFavorito(res, 200, favorito);
}

async function eliminar(req, res) {
    const favorito = await buscarPropioOFallar(req.params.id, req.usuario);

    await favorito.deleteOne();

    res.status(204).end();
}

module.exports = {
    listar,
    obtener,
    crear,
    actualizar,
    eliminar
};
