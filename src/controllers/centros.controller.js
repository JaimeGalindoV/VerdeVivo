const mongoose = require('mongoose');
const Centro = require('../models/centro.model');
const HttpError = require('../utils/HttpError');

async function listar(req, res) {
    const { material } = req.query;
    const filtro = {};

    if (material !== undefined) {
        if (!mongoose.Types.ObjectId.isValid(material)) {
            throw new HttpError(400, 'El identificador no es válido');
        }

        filtro.materiales = material;
    }

    const centros = await Centro.find(filtro)
        .sort({ nombre: 1 })
        .populate('materiales', 'nombre');

    res.json({ centros });
}

module.exports = {
    listar
};
