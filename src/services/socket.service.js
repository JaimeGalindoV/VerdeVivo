const { Server } = require('socket.io');
const env = require('../config/env');
const Usuario = require('../models/usuario.model');
const HttpError = require('../utils/HttpError');
const { leerSesion } = require('./sesion.service');

let io;

function inicializarSocket(server) {
    if (io) {
        throw new Error('Socket.IO ya está inicializado');
    }

    // Igual que la API: sin CORS_ORIGIN solo se aceptan conexiones del mismo origen.
    io = new Server(server, env.CORS_ORIGIN.length ? { cors: { origin: env.CORS_ORIGIN } } : {});

    io.use(async (socket, next) => {
        const token = socket.handshake.auth?.token;

        if (typeof token !== 'string' || !token) {
            return next(new Error('Falta el token de acceso'));
        }

        let sesion;

        try {
            sesion = await leerSesion(token);
        } catch (error) {
            return next(error instanceof HttpError ? new Error(error.message) : error);
        }

        const { payload, usuario } = sesion;

        if (socket.handshake.auth?.adminOnly === true && usuario.rol !== 'admin') {
            return next(new Error('Esta conexión requiere una cuenta de administrador'));
        }

        socket.data.usuarioId = usuario._id.toString();
        socket.data.esAdmin = usuario.rol === 'admin';
        socket.data.expiraEn = payload.exp * 1000;
        // Identifica la sesión para desconectar sus sockets al hacer logout.
        socket.data.jti = payload.jti;
        return next();
    });

    io.on('connection', socket => {
        socket.join(`usuario:${socket.data.usuarioId}`);

        if (socket.data.esAdmin) {
            socket.join('administradores');
        }

        const hastaExpiracion = socket.data.expiraEn - Date.now();
        const temporizador = setTimeout(() => socket.disconnect(true), hastaExpiracion);
        temporizador.unref?.();
        socket.once('disconnect', () => clearTimeout(temporizador));
    });

    return io;
}

async function emitirReporteCreado() {
    if (!io) return;

    try {
        const sockets = await io.in('administradores').fetchSockets();
        const vigentes = sockets.filter(socket => socket.data.expiraEn > Date.now());
        const usuarios = await Usuario.find({
            _id: { $in: vigentes.map(socket => socket.data.usuarioId) },
            rol: 'admin'
        }).select('_id').lean();
        const idsVigentes = new Set(usuarios.map(usuario => String(usuario._id)));

        for (const socket of sockets) {
            if (!idsVigentes.has(socket.data.usuarioId)) {
                socket.disconnect(true);
            } else {
                socket.emit('reporte:creado');
            }
        }
    } catch (error) {
        console.error('No se pudo notificar la creación del reporte:', error);
    }
}

function emitirReporteActualizado(usuarioId, reporte) {
    if (!io) return;

    io.to(`usuario:${usuarioId}`).emit('reporte:actualizado', {
        reporteId: String(reporte._id),
        estado: reporte.estado,
        respuestaAdmin: reporte.respuestaAdmin || ''
    });
}

/**
 * Desconecta los sockets abiertos con un token (jti) que se acaba de revocar con logout.
 */
async function desconectarSesion(jti) {
    if (!io) return;

    const sockets = await io.fetchSockets();

    for (const socket of sockets) {
        if (socket.data.jti === jti) {
            socket.disconnect(true);
        }
    }
}

module.exports = {
    inicializarSocket,
    desconectarSesion,
    emitirReporteCreado,
    emitirReporteActualizado
};
