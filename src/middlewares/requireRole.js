const HttpError = require('../utils/HttpError');

function requireRole(rol) {
    return function (req, res, next) {
        if (!req.usuario || req.usuario.rol !== rol) {
            throw new HttpError(403, 'No tienes permiso para esta acción');
        }

        next();
    };
}

module.exports = requireRole;
