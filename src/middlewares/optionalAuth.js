// TODO(Ana): esto es responsabilidad tuya segun docs/diseno.md; lo hice yo para no
// bloquear auth/reportes/favoritos. Revisalo y ajustalo cuando llegues a tu tarea.
const Usuario = require('../models/usuario.model');
const { verificarToken } = require('../services/token.service');

async function optionalAuth(req, res, next) {
    const encabezado = req.headers.authorization || '';
    const [tipo, token] = encabezado.split(' ');

    if (tipo !== 'Bearer' || !token) {
        return next();
    }

    try {
        const payload = verificarToken(token);
        const usuario = await Usuario.findById(payload.sub);

        if (usuario) {
            req.usuario = usuario;
        }
    } catch {
        // sin token valido, se deja pasar sin req.usuario
    }

    next();
}

module.exports = optionalAuth;
