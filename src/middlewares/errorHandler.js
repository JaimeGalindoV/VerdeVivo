const mongoose = require('mongoose');
const HttpError = require('../utils/HttpError');

function noEncontrado(req, res) {
    res.status(404).json({ error: 'Ruta no encontrada' });
}

function manejadorErrores(err, req, res, next) {
    if (err instanceof HttpError) {
        return res.status(err.status).json({
            error: err.message,
            ...(err.detalles ? { detalles: err.detalles } : {})
        });
    }

    if (err instanceof mongoose.Error.ValidationError) {
        const detalles = Object.values(err.errors).map(error => ({
            campo: error.path,
            mensaje: error.message
        }));

        return res.status(400).json({ error: 'Datos inválidos', detalles });
    }

    if (err instanceof mongoose.Error.CastError) {
        return res.status(400).json({ error: 'El identificador no es válido' });
    }

    if (err.code === 11000) {
        const detalles = Object.keys(err.keyValue || {}).map(campo => ({ campo }));

        return res.status(409).json({ error: 'Ya existe un registro con ese valor', detalles });
    }

    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'El cuerpo no es JSON válido' });
    }

    if (process.env.NODE_ENV !== 'test') {
        console.error(err);
    }

    return res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = {
    noEncontrado,
    manejadorErrores
};
