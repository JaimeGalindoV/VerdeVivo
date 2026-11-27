const request = require('supertest');
const app = require('../../src/app');
const Material = require('../../src/models/material.model');

describe('GET /api/materiales', () => {
    it('regresa los materiales ordenados por nombre', async () => {
        await Material.insertMany([{ nombre: 'Vidrios' }, { nombre: 'Electronicos' }]);

        const respuesta = await request(app).get('/api/materiales');

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.materiales.map(material => material.nombre)).toEqual([
            'Electronicos',
            'Vidrios'
        ]);
    });
});
