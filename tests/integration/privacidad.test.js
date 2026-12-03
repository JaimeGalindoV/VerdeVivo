const request = require('supertest');
const app = require('../../src/app');

describe('GET /privacidad', () => {
    it('sirve el aviso de privacidad como HTML', async () => {
        const respuesta = await request(app).get('/privacidad');

        expect(respuesta.status).toBe(200);
        expect(respuesta.headers['content-type']).toMatch(/text\/html/);
        expect(respuesta.text).toContain('<title>Aviso de privacidad | Verde Vivo</title>');
    });

    it('incluye el correo de contacto, la fecha de actualización y el contexto académico', async () => {
        const { text } = await request(app).get('/privacidad');

        expect(text).toContain('mailto:contact@jaimegv.dev');
        expect(text).toContain('datetime="2026-12-02"');
        expect(text).toContain('ITESO');
    });

    it('la página principal enlaza al aviso', async () => {
        const { text } = await request(app).get('/');

        expect(text).toContain('href="/privacidad"');
    });
});
