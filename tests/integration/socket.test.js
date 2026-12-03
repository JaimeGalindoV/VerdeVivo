const http = require('http');
const request = require('supertest');
const { io: crearClienteSocket } = require('socket.io-client');
const app = require('../../src/app');
const Usuario = require('../../src/models/usuario.model');
const { inicializarSocket } = require('../../src/services/socket.service');
const { crearUsuario, crearAdmin, bearer, tokenDe } = require('../helpers/auth');
const { crearCentro } = require('../helpers/datos');

let server;
let io;
let url;

function crearSocket(token, adminOnly = false) {
    return crearClienteSocket(url, {
        auth: token ? { token, ...(adminOnly ? { adminOnly: true } : {}) } : {},
        reconnection: false,
        timeout: 5000
    });
}

function esperarEvento(socket, evento, timeout = 3000) {
    return new Promise((resolve, reject) => {
        const temporizador = setTimeout(() => {
            socket.off(evento, escuchar);
            reject(new Error(`No se recibió el evento ${evento}`));
        }, timeout);
        const escuchar = datos => {
            clearTimeout(temporizador);
            resolve(datos);
        };
        socket.once(evento, escuchar);
    });
}

async function esperarConexion(socket) {
    if (socket.connected) return;
    await new Promise((resolve, reject) => {
        socket.once('connect', resolve);
        socket.once('connect_error', reject);
    });
}

async function crearReporte(usuario, centro) {
    return request(app)
        .post(`/api/centros/${centro._id}/reportes`)
        .set('Authorization', bearer(usuario))
        .send({ tipo: 'otro', descripcion: 'Información incorrecta' });
}

beforeAll(async () => {
    server = http.createServer(app);
    io = inicializarSocket(server);
    await new Promise(resolve => {
        server.listen(0, '127.0.0.1', resolve);
    });
    url = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
    await new Promise(resolve => io.close(resolve));
});

describe('Socket.IO de reportes', () => {
    it('envía altas solo a administradores y cambios al autor del reporte', async () => {
        const usuario = await crearUsuario();
        const admin = await crearAdmin();
        const centro = await crearCentro();
        const sinToken = crearSocket();
        const errorAuth = new Promise(resolve => sinToken.once('connect_error', resolve));
        await expect(errorAuth).resolves.toMatchObject({ message: 'Falta el token de acceso' });
        sinToken.close();

        const sinRolAdmin = crearSocket(tokenDe(usuario), true);
        const errorRol = new Promise(resolve => sinRolAdmin.once('connect_error', resolve));
        await expect(errorRol).resolves.toMatchObject({
            message: 'Esta conexión requiere una cuenta de administrador'
        });
        sinRolAdmin.close();

        const clienteAdmin = crearSocket(tokenDe(admin));
        const clienteUsuario = crearSocket(tokenDe(usuario));
        await Promise.all([esperarConexion(clienteAdmin), esperarConexion(clienteUsuario)]);

        try {
            const avisoAdmin = esperarEvento(clienteAdmin, 'reporte:creado');
            const avisoUsuario = new Promise(resolve => {
                clienteUsuario.once('reporte:creado', resolve);
            });
            const respuesta = await crearReporte(usuario, centro);

            expect(respuesta.status).toBe(201);
            await expect(avisoAdmin).resolves.toBeUndefined();
            await expect(Promise.race([
                avisoUsuario.then(() => true),
                new Promise(resolve => setTimeout(() => resolve(false), 100))
            ])).resolves.toBe(false);

            const cambioReporte = esperarEvento(clienteUsuario, 'reporte:actualizado');
            const actualizado = await request(app)
                .patch(`/api/reportes/${respuesta.body.reporte._id}`)
                .set('Authorization', bearer(admin))
                .send({ estado: 'resuelto', respuestaAdmin: 'Gracias por avisar' });

            expect(actualizado.status).toBe(200);
            await expect(cambioReporte).resolves.toMatchObject({
                reporteId: respuesta.body.reporte._id,
                estado: 'resuelto',
                respuestaAdmin: 'Gracias por avisar'
            });
        } finally {
            clienteAdmin.close();
            clienteUsuario.close();
        }
    });

    it('deja de notificar al desconectarse y permite reconectarse', async () => {
        const usuario = await crearUsuario();
        const admin = await crearAdmin();
        const centro = await crearCentro();
        const cliente = crearSocket(tokenDe(admin));
        await esperarConexion(cliente);

        try {
            const primerAviso = esperarEvento(cliente, 'reporte:creado');
            expect((await crearReporte(usuario, centro)).status).toBe(201);
            await expect(primerAviso).resolves.toBeUndefined();

            cliente.disconnect();
            await new Promise(resolve => setTimeout(resolve, 50));
            expect(await io.in('administradores').fetchSockets()).toHaveLength(0);

            cliente.connect();
            await esperarConexion(cliente);
            const avisoTrasReconectar = esperarEvento(cliente, 'reporte:creado');
            expect((await crearReporte(usuario, centro)).status).toBe(201);
            await expect(avisoTrasReconectar).resolves.toBeUndefined();
        } finally {
            cliente.close();
        }
    });

    it('desconecta al administrador cuyo rol fue revocado antes del siguiente aviso', async () => {
        const usuario = await crearUsuario();
        const admin = await crearAdmin();
        const centro = await crearCentro();
        const cliente = crearSocket(tokenDe(admin));
        await esperarConexion(cliente);
        const desconexion = new Promise(resolve => cliente.once('disconnect', resolve));

        try {
            await Usuario.updateOne({ _id: admin._id }, { $set: { rol: 'usuario' } });
            expect((await crearReporte(usuario, centro)).status).toBe(201);
            await expect(desconexion).resolves.toBe('io server disconnect');
            expect(await io.in('administradores').fetchSockets()).toHaveLength(0);
        } finally {
            cliente.close();
        }
    });
});

describe('Socket.IO y cierre de sesión', () => {
    it('al hacer logout se desconectan solo los sockets de esa sesión', async () => {
        const usuario = await crearUsuario();
        const tokenCerrado = tokenDe(usuario);
        const tokenActivo = tokenDe(usuario);
        const clienteCerrado = crearSocket(tokenCerrado);
        const clienteActivo = crearSocket(tokenActivo);
        await Promise.all([esperarConexion(clienteCerrado), esperarConexion(clienteActivo)]);

        try {
            const desconexion = new Promise(resolve => clienteCerrado.once('disconnect', resolve));
            const respuesta = await request(app)
                .post('/api/auth/logout')
                .set('Authorization', `Bearer ${tokenCerrado}`);

            expect(respuesta.status).toBe(204);
            await expect(desconexion).resolves.toBe('io server disconnect');
            expect(clienteActivo.connected).toBe(true);
        } finally {
            clienteCerrado.close();
            clienteActivo.close();
        }
    });

    it('rechaza conectar con un token revocado', async () => {
        const token = tokenDe(await crearUsuario());
        await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);

        const cliente = crearSocket(token);
        const error = new Promise(resolve => cliente.once('connect_error', resolve));

        await expect(error).resolves.toMatchObject({
            message: 'El token ya no es válido porque se cerró la sesión'
        });
        cliente.close();
    });
});
