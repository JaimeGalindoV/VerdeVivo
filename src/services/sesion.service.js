const Usuario = require('../models/usuario.model');
const HttpError = require('../utils/HttpError');
const { verificarToken, estaRevocado } = require('./token.service');

// Los mensajes mencionan "token" a propósito: el frontend los usa para detectar que debe cerrar la sesión local.
const MENSAJE_INVALIDO = 'El token no es válido o venció';
const MENSAJE_REVOCADO = 'El token ya no es válido porque se cerró la sesión';

/**
 * Valida un JWT de la API y regresa { payload, usuario }.
 * Lanza HttpError 401 si el token no es válido, venció, se revocó con logout o el usuario ya no existe.
 * La usan los middlewares auth y optionalAuth, y la conexión de Socket.IO.
 */
async function leerSesion(token) {
    let payload;

    try {
        payload = verificarToken(token);
    } catch {
        throw new HttpError(401, MENSAJE_INVALIDO);
    }

    // Los tokens emitidos antes de que existiera el logout no traen jti y no se podrían revocar.
    if (!payload.jti) {
        throw new HttpError(401, MENSAJE_INVALIDO);
    }

    if (await estaRevocado(payload.jti)) {
        throw new HttpError(401, MENSAJE_REVOCADO);
    }

    const usuario = await Usuario.findById(payload.sub);

    if (!usuario) {
        throw new HttpError(401, 'El usuario ya no existe');
    }

    return { payload, usuario };
}

module.exports = {
    leerSesion
};
