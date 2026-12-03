const { leerSesion } = require('../services/sesion.service');
const HttpError = require('../utils/HttpError');

async function auth(req, res, next) {
    const encabezado = req.headers.authorization || '';
    const [tipo, token] = encabezado.split(' ');

    if (tipo !== 'Bearer' || !token) {
        throw new HttpError(401, 'Falta el token de acceso');
    }

    const { payload, usuario } = await leerSesion(token);

    req.usuario = usuario;
    // Datos del token actual (jti, exp); los usa el logout para revocarlo.
    req.sesion = payload;
    next();
}

module.exports = auth;
