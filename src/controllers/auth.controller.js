const Usuario = require('../models/usuario.model');
const env = require('../config/env');
const { verificarIdToken } = require('../services/google.service');
const { firmarToken } = require('../services/token.service');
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

module.exports = {
    google,
    me
};
