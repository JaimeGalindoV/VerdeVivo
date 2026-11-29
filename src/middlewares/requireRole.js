// TODO(Ana): esto es responsabilidad tuya segun docs/diseno.md; lo hice yo para no
// bloquear auth/reportes/favoritos. Revisalo y ajustalo cuando llegues a tu tarea.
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
