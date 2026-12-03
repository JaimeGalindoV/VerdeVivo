const Usuario = require('../models/usuario.model');
const env = require('../config/env');
const { verificarIdToken } = require('../services/google.service');
const { firmarToken, revocarToken } = require('../services/token.service');
const { desconectarSesion } = require('../services/socket.service');
const HttpError = require('../utils/HttpError');

async function google(req, res) {
    const { idToken } = req.body;

    if (!idToken) {
        throw new HttpError(400, 'Falta el idToken');
    }

    const datos = await verificarIdToken(idToken);

    let usuario = await Usuario.findOne({ googleId: datos.googleId });

    if (!usuario) {
        const rol = env.ADMIN_EMAILS.includes(datos.email) ? 'admin' : 'usuario';

        usuario = await Usuario.create({ ...datos, rol });
    }

    const token = firmarToken(usuario);

    res.json({ token, usuario });
}

async function me(req, res) {
    res.json({ usuario: req.usuario });
}

/**
 * Cierra la sesión actual: revoca el token con el que se hizo la petición
 * y desconecta sus sockets. Las sesiones del usuario en otros dispositivos siguen activas.
 */
async function logout(req, res) {
    await revocarToken(req.sesion);
    await desconectarSesion(req.sesion.jti);

    res.status(204).end();
}

module.exports = {
    google,
    me,
    logout
};
