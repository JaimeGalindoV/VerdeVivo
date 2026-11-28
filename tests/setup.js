process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-de-pruebas';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
process.env.GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || 'test-client-id.apps.googleusercontent.com';
process.env.ADMIN_EMAILS = process.env.ADMIN_EMAILS || 'admin@iteso.mx';

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { conectar, desconectar } = require('../src/config/db');

jest.setTimeout(30000);

let mongoServer;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await conectar(mongoServer.getUri());
});

afterEach(async () => {
    const colecciones = mongoose.connection.collections;

    await Promise.all(
        Object.values(colecciones).map(coleccion => coleccion.deleteMany({}))
    );
});

afterAll(async () => {
    await desconectar();
    await mongoServer.stop();
});
