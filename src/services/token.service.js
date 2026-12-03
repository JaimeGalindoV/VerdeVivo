const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const TokenRevocado = require('../models/token-revocado.model');

/**
 * Firma el JWT de la API. Cada token lleva un identificador único (jti)
 * para poder revocarlo al cerrar sesión sin afectar otras sesiones del usuario.
 */
function firmarToken(usuario) {
    return jwt.sign({ sub: usuario._id.toString(), rol: usuario.rol }, env.JWT_SECRET, {
        expiresIn: env.JWT_EXPIRES_IN,
        jwtid: crypto.randomUUID()
    });
}

function verificarToken(token) {
    return jwt.verify(token, env.JWT_SECRET);
}

/**
 * Revoca un token ya verificado. Se guarda hasta su vencimiento original (exp).
 * Es idempotente: revocar dos veces el mismo token no falla.
 */
async function revocarToken(payload) {
    await TokenRevocado.updateOne(
        { jti: payload.jti },
        { $setOnInsert: { jti: payload.jti, usuario: payload.sub, expiraEn: new Date(payload.exp * 1000) } },
        { upsert: true }
    );
}

async function estaRevocado(jti) {
    return Boolean(await TokenRevocado.exists({ jti }));
}

module.exports = {
    firmarToken,
    verificarToken,
    revocarToken,
    estaRevocado
};
