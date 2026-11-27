const request = require('supertest');
const app = require('../../src/app');
const Material = require('../../src/models/material.model');
const Centro = require('../../src/models/centro.model');

describe('GET /api/centros', () => {
    it('filtra por material y regresa los materiales poblados', async () => {
        const [ropa, papel] = await Material.insertMany([
            { nombre: 'Ropa y calzado' },
            { nombre: 'Papel y carton' }
        ]);

        await Centro.insertMany([
            { nombre: 'Bred', materiales: [ropa._id] },
            { nombre: 'Casa CEM', materiales: [papel._id] }
        ]);

        const respuesta = await request(app).get(`/api/centros?material=${ropa._id}`);

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.centros).toHaveLength(1);
        expect(respuesta.body.centros[0].nombre).toBe('Bred');
        expect(respuesta.body.centros[0].materiales).toEqual([
            { _id: ropa._id.toString(), nombre: 'Ropa y calzado' }
        ]);
    });
});
