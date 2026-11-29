const express = require('express');
const request = require('supertest');
const app = require('../../src/app');
const { manejadorErrores } = require('../../src/middlewares/errorHandler');

describe('manejo de errores', () => {
    it('GET a una ruta inexistente responde 404 con error', async () => {
        const respuesta = await request(app).get('/api/no-existe');

        expect(respuesta.status).toBe(404);
        expect(respuesta.body).toEqual({ error: 'Ruta no encontrada' });
    });

    it('GET /api/centros con un material invalido en el filtro responde 400', async () => {
        const respuesta = await request(app).get('/api/centros?materiales=abc');

        expect(respuesta.status).toBe(400);
        expect(respuesta.body.error).toBeDefined();
    });

    it('POST con JSON mal formado responde 400', async () => {
        const appPrueba = express();
        appPrueba.use(express.json());
        appPrueba.post('/prueba', (req, res) => res.json({ ok: true }));
        appPrueba.use(manejadorErrores);

        const respuesta = await request(appPrueba)
            .post('/prueba')
            .set('Content-Type', 'application/json')
            .send('{ json invalido');

        expect(respuesta.status).toBe(400);
        expect(respuesta.body).toEqual({ error: 'El cuerpo no es JSON válido' });
    });
});
