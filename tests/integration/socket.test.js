const http = require('http');
const request = require('supertest');
const { io: crearClienteSocket } = require('socket.io-client');
const app = require('../../src/app');
const { inicializarSocket } = require('../../src/services/socket.service');
const { crearUsuario, crearAdmin, bearer, tokenDe } = require('../helpers/auth');
const { crearCentro } = require('../helpers/datos');

let server;
let io;
let url;

function esperarRechazo(token) {
    const cliente = crearClienteSocket(url, {
        auth: token ? { token } : {},
        reconnection: false,
        timeout: 5000
    });

    return new Promise((resolve, reject) => {
        cliente.once('connect_error', error => {
            cliente.close();
            resolve(error);
        });
        cliente.once('connect', () => {
            cliente.close();
            reject(new Error('La conexión debió ser rechazada'));
        });
    });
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
    it('solo permite administradores y notifica cuando se crea un reporte', async () => {
        const usuario = await crearUsuario();
        const admin = await crearAdmin();
        const centro = await crearCentro();

        const sinToken = await esperarRechazo();
        const usuarioRegular = await esperarRechazo(tokenDe(usuario));
        expect(sinToken.message).toMatch(/token/i);
        expect(usuarioRegular.message).toMatch(/administrador/i);

        const clienteAdmin = crearClienteSocket(url, {
            auth: { token: tokenDe(admin) },
            reconnection: false,
            timeout: 5000
        });

        try {
            await new Promise((resolve, reject) => {
                clienteAdmin.once('connect', resolve);
                clienteAdmin.once('connect_error', reject);
            });

            const nuevoReporte = new Promise(resolve => {
                clienteAdmin.once('reporte:creado', resolve);
            });
            const respuesta = await request(app)
                .post(`/api/centros/${centro._id}/reportes`)
                .set('Authorization', bearer(usuario))
                .send({ tipo: 'otro', descripcion: 'Información incorrecta' });

            expect(respuesta.status).toBe(201);
            await expect(nuevoReporte).resolves.toBeUndefined();
        } finally {
            clienteAdmin.close();
        }
    });
});
