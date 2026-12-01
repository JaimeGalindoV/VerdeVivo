const request = require('supertest');
const app = require('../../src/app');
const env = require('../../src/config/env');

describe('GET /api/health', () => {
    it('responde 200 con status ok', async () => {
        const respuesta = await request(app).get('/api/health');

        expect(respuesta.status).toBe(200);
        expect(respuesta.body).toEqual({ status: 'ok' });
    });

    describe('GET /api/config', () => {
        it('expone solo la configuración pública necesaria para el frontend', async () => {
            const respuesta = await request(app).get('/api/config');

            expect(respuesta.status).toBe(200);
            expect(respuesta.body).toEqual({
                googleClientId: env.GOOGLE_CLIENT_ID || ''
            });
        });

        describe('Frontend público', () => {
            it('sirve la página de inicio y sus recursos estáticos', async () => {
                const [pagina, estilos, script] = await Promise.all([
                    request(app).get('/'),
                    request(app).get('/assets/site.css'),
                    request(app).get('/assets/site.js')
                ]);

                expect(pagina.status).toBe(200);
                expect(pagina.text).toContain('Verde Vivo');
                expect(estilos.status).toBe(200);
                expect(script.status).toBe(200);
                expect(script.text).toContain("api('/materiales')");
            });
        });
    });
});
