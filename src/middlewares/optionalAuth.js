const { leerSesion } = require('../services/sesion.service');

async function optionalAuth(req, res, next) {
    const encabezado = req.headers.authorization || '';
    const [tipo, token] = encabezado.split(' ');

    if (tipo !== 'Bearer' || !token) {
        return next();
    }

    try {
        const { payload, usuario } = await leerSesion(token);

        req.usuario = usuario;
        req.sesion = payload;
    } catch {
        // Token inválido, vencido o revocado: se deja pasar sin req.usuario.
    }

    next();
}

module.exports = optionalAuth;
