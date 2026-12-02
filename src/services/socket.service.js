const { Server } = require('socket.io');
const env = require('../config/env');
const Usuario = require('../models/usuario.model');
const { verificarToken } = require('./token.service');

let io;

function inicializarSocket(server) {
    if (io) {
        throw new Error('Socket.IO ya está inicializado');
    }

    io = new Server(server, {
        cors: {
            origin: env.CORS_ORIGIN.length ? env.CORS_ORIGIN : true
        }
    });

    io.use(async (socket, next) => {
        const token = socket.handshake.auth?.token;

        if (typeof token !== 'string' || !token) {
            return next(new Error('Falta el token de acceso'));
        }

        let payload;

        try {
            payload = verificarToken(token);
        } catch {
            return next(new Error('El token no es válido o venció'));
        }

        try {
            const usuario = await Usuario.findById(payload.sub).select('_id rol');

            if (!usuario || usuario.rol !== 'admin') {
                return next(new Error('Esta conexión requiere una cuenta de administrador'));
            }

            socket.data.usuarioId = usuario._id.toString();
            return next();
        } catch (error) {
            return next(error);
        }
    });

    io.on('connection', socket => {
        socket.join('administradores');
    });

    return io;
}

function emitirReporteCreado() {
    if (io) {
        io.to('administradores').emit('reporte:creado');
    }
}

module.exports = {
    inicializarSocket,
    emitirReporteCreado
};
