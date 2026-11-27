process.env.NODE_ENV = 'test';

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
