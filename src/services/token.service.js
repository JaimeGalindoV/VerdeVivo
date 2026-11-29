const jwt = require('jsonwebtoken');
const env = require('../config/env');

function firmarToken(usuario) {
    return jwt.sign({ sub: usuario._id.toString(), rol: usuario.rol }, env.JWT_SECRET, {
        expiresIn: env.JWT_EXPIRES_IN
    });
}

function verificarToken(token) {
    return jwt.verify(token, env.JWT_SECRET);
}

module.exports = {
    firmarToken,
    verificarToken
};
