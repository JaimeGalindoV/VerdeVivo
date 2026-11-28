// TODO(Ana): esto es responsabilidad tuya segun docs/diseno.md; lo hice yo para no
// bloquear auth/reportes/favoritos. Revisalo y ajustalo cuando llegues a tu tarea.
const Usuario = require('../models/usuario.model');
const { verificarToken } = require('../services/token.service');
const HttpError = require('../utils/HttpError');

async function auth(req, res, next) {
    const encabezado = req.headers.authorization || '';
    const [tipo, token] = encabezado.split(' ');

    if (tipo !== 'Bearer' || !token) {
        throw new HttpError(401, 'Falta el token de acceso');
    }

    let payload;

    try {
        payload = verificarToken(token);
    } catch {
        throw new HttpError(401, 'El token no es válido o venció');
    }

    const usuario = await Usuario.findById(payload.sub);

    if (!usuario) {
        throw new HttpError(401, 'El usuario ya no existe');
    }

    req.usuario = usuario;
    next();
}

module.exports = auth;
