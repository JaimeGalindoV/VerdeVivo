const request = require('supertest');
const app = require('../../src/app');

describe('GET /api/health', () => {
    it('responde 200 con status ok', async () => {
        const respuesta = await request(app).get('/api/health');

        expect(respuesta.status).toBe(200);
        expect(respuesta.body).toEqual({ status: 'ok' });
    });
});
